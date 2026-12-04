import "server-only";
import { db } from "@/db/client";
import {
  companies,
  companyPartnerships,
  companySaleDismissals,
  companySaleListings,
  companySaleOffers,
  companySaleRecords,
  emailVerificationCodes,
  exchangePurchases,
  friendships,
  government,
  governmentActivationCodes,
  invoices,
  ipComplaints,
  issuanceEligibleVoters,
  issuanceVotes,
  jobApplications,
  jobs,
  leverageRequests,
  loanActions,
  loanInstalments,
  loanPayments,
  loans,
  marketOrders,
  marketPositions,
  marketTradePositions,
  marketplaceContractApplications,
  marketplaceContracts,
  marketplaceOffers,
  marketplaceOrderRatings,
  marketplaceOrders,
  marketplaceWantedRequests,
  marketplaceWantedResponses,
  mediaComments,
  mediaLikes,
  mediaPosts,
  mediaShares,
  notifications,
  offlineAuthTokens,
  partnershipSettlements,
  promoCodeRedemptions,
  promotionCampaigns,
  refundRequests,
  registrationCodes,
  supportMessages,
  supportRequests,
  supportThreads,
  transactions,
  users,
} from "@/db/schema";
import { and, eq, inArray, lte, or, sql } from "drizzle-orm";
import { nextTxRef } from "./txref";
import { recordAudit } from "./audit";

export interface BanPurgeResult {
  purgedUsers: number;
  sweptAeros: number;
  skippedUsernames: string[];
}

/**
 * Purges accounts that have been BANNED for >= 24 hours.
 * Preserves the Monetary Supply Invariant by sweeping any remaining user and
 * owned-company balances back to the Central Reserve (Treasury) before
 * removing personal/banned data from Neon.
 * Suspended accounts are NEVER purged or swept.
 */
export async function purgeExpiredBannedAccounts(
  cutoffHours = 24,
): Promise<BanPurgeResult> {
  const cutoff = new Date(Date.now() - cutoffHours * 60 * 60 * 1000);

  const candidates = await db
    .select({
      id: users.id,
      username: users.username,
      bannedAt: users.bannedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(
      and(
        eq(users.status, "BANNED"),
        or(
          lte(users.bannedAt, cutoff),
          and(sql`${users.bannedAt} IS NULL`, lte(users.createdAt, cutoff)),
        ),
      ),
    );

  let purgedUsers = 0;
  let sweptAeros = 0;
  const skippedUsernames: string[] = [];

  for (const candidate of candidates) {
    try {
      const swept = await db.transaction(async (tx) => {
        const [govRow] = await tx.select().from(government).limit(1).for("update");
        if (!govRow) throw new Error("Government singleton missing.");

        const [u] = await tx
          .select()
          .from(users)
          .where(and(eq(users.id, candidate.id), eq(users.status, "BANNED")))
          .limit(1)
          .for("update");

        if (!u) return 0;

        let totalSweptForUser = 0;

        // 1. Lock and sweep any owned company balances back to Treasury
        const ownedCompanies = await tx
          .select()
          .from(companies)
          .where(eq(companies.ownerUserId, u.id))
          .for("update");

        const ownedCompanyIds = ownedCompanies.map((c) => c.id);

        for (const comp of ownedCompanies) {
          if (comp.balance > 0) {
            const amt = comp.balance;
            await tx
              .update(companies)
              .set({ balance: 0, status: "REVOKED" })
              .where(eq(companies.id, comp.id));

            await tx
              .update(government)
              .set({ balance: sql`${government.balance} + ${amt}` })
              .where(eq(government.id, govRow.id));

            const txRef = await nextTxRef(tx);
            await tx.insert(transactions).values({
              txRef,
              type: "COMPANY_ADJUSTMENT_DEBIT",
              senderType: "COMPANY",
              senderId: null,
              senderUsername: "deleted-company",
              receiverType: "GOVERNMENT",
              receiverId: govRow.id,
              receiverUsername: govRow.username,
              grossAmount: amt,
              taxAmount: 0,
              netAmount: amt,
              taxRateBpApplied: 0,
              reason: "24h banned account company treasury sweep",
            });
            totalSweptForUser += amt;
          }
        }

        // 2. Sweep user personal balance back to Treasury
        if (u.balance > 0) {
          const amt = u.balance;
          await tx
            .update(users)
            .set({ balance: 0 })
            .where(eq(users.id, u.id));

          await tx
            .update(government)
            .set({ balance: sql`${government.balance} + ${amt}` })
            .where(eq(government.id, govRow.id));

          const txRef = await nextTxRef(tx);
          await tx.insert(transactions).values({
            txRef,
            type: "ADMIN_ADJUSTMENT_DEBIT",
            senderType: "USER",
            senderId: null,
            senderUsername: "deleted-account",
            receiverType: "GOVERNMENT",
            receiverId: govRow.id,
            receiverUsername: govRow.username,
            grossAmount: amt,
            taxAmount: 0,
            netAmount: amt,
            taxRateBpApplied: 0,
            reason: "24h banned account treasury sweep",
          });
          totalSweptForUser += amt;
        }

        // 3. Anonymize historical ledger references so no banned username/ID lingers
        await tx
          .update(transactions)
          .set({ senderId: null, senderUsername: "deleted-account" })
          .where(eq(transactions.senderId, u.id));
        await tx
          .update(transactions)
          .set({ receiverId: null, receiverUsername: "deleted-account" })
          .where(eq(transactions.receiverId, u.id));

        for (const cid of ownedCompanyIds) {
          await tx
            .update(transactions)
            .set({ senderId: null, senderUsername: "deleted-company" })
            .where(eq(transactions.senderId, cid));
          await tx
            .update(transactions)
            .set({ receiverId: null, receiverUsername: "deleted-company" })
            .where(eq(transactions.receiverId, cid));
        }

        // 4. Clean up all owned company child dependencies before removing companies
        if (ownedCompanyIds.length > 0) {
          const companyPartnershipRows = await tx
            .select({ id: companyPartnerships.id })
            .from(companyPartnerships)
            .where(
              or(
                inArray(companyPartnerships.initiatorCompanyId, ownedCompanyIds),
                inArray(companyPartnerships.partnerCompanyId, ownedCompanyIds),
              ),
            );
          const pIds = companyPartnershipRows.map((p) => p.id);
          if (pIds.length > 0) {
            await tx.delete(partnershipSettlements).where(inArray(partnershipSettlements.partnershipId, pIds));
            await tx.delete(companyPartnerships).where(inArray(companyPartnerships.id, pIds));
          }

          const compJobs = await tx
            .select({ id: jobs.id })
            .from(jobs)
            .where(inArray(jobs.employerCompanyId, ownedCompanyIds));
          if (compJobs.length > 0) {
            await tx.delete(jobApplications).where(inArray(jobApplications.jobId, compJobs.map((j) => j.id)));
            await tx.delete(jobs).where(inArray(jobs.employerCompanyId, ownedCompanyIds));
          }

          await tx.delete(marketplaceOrderRatings).where(
            or(
              inArray(marketplaceOrderRatings.raterCompanyId, ownedCompanyIds),
              inArray(marketplaceOrderRatings.ratedCompanyId, ownedCompanyIds),
            ),
          );
          await tx.delete(marketplaceOrders).where(
            or(
              inArray(marketplaceOrders.sellerCompanyId, ownedCompanyIds),
              inArray(marketplaceOrders.buyerCompanyId, ownedCompanyIds),
            ),
          );
          await tx.delete(marketplaceOffers).where(inArray(marketplaceOffers.companyId, ownedCompanyIds));
          await tx.delete(marketplaceContractApplications).where(inArray(marketplaceContractApplications.applicantCompanyId, ownedCompanyIds));
          await tx.delete(marketplaceContracts).where(
            or(
              inArray(marketplaceContracts.issuerCompanyId, ownedCompanyIds),
              inArray(marketplaceContracts.awardedToCompanyId, ownedCompanyIds),
            ),
          );
          await tx.delete(promotionCampaigns).where(inArray(promotionCampaigns.companyId, ownedCompanyIds));
          await tx.delete(ipComplaints).where(
            or(
              inArray(ipComplaints.complainantCompanyId, ownedCompanyIds),
              inArray(ipComplaints.accusedCompanyId, ownedCompanyIds),
            ),
          );
          await tx.delete(companySaleRecords).where(inArray(companySaleRecords.companyId, ownedCompanyIds));
          await tx.delete(companySaleOffers).where(inArray(companySaleOffers.companyId, ownedCompanyIds));
          await tx.delete(companySaleListings).where(inArray(companySaleListings.companyId, ownedCompanyIds));
          const compLoans = await tx.select({ id: loans.id }).from(loans).where(inArray(loans.companyId, ownedCompanyIds));
          if (compLoans.length > 0) {
            const lIds = compLoans.map((l) => l.id);
            await tx.delete(loanActions).where(inArray(loanActions.loanId, lIds));
            await tx.delete(loanPayments).where(inArray(loanPayments.loanId, lIds));
            await tx.delete(loanInstalments).where(inArray(loanInstalments.loanId, lIds));
            await tx.delete(loans).where(inArray(loans.companyId, ownedCompanyIds));
          }
          await tx.delete(invoices).where(
            or(
              inArray(invoices.companyId, ownedCompanyIds),
              inArray(invoices.recipientCompanyId, ownedCompanyIds),
            ),
          );
        }

        // 5. Clean up all personal user dependencies
        await tx.delete(friendships).where(or(eq(friendships.requesterId, u.id), eq(friendships.addresseeId, u.id)));
        await tx.delete(mediaLikes).where(eq(mediaLikes.userId, u.id));
        await tx.delete(mediaShares).where(eq(mediaShares.userId, u.id));
        await tx.delete(mediaComments).where(eq(mediaComments.authorId, u.id));
        // Delete comments/likes/shares on user's media posts before deleting posts
        const userPostRows = await tx.select({ id: mediaPosts.id }).from(mediaPosts).where(eq(mediaPosts.authorId, u.id));
        if (userPostRows.length > 0) {
          const postIds = userPostRows.map((p) => p.id);
          await tx.delete(mediaLikes).where(inArray(mediaLikes.postId, postIds));
          await tx.delete(mediaShares).where(inArray(mediaShares.postId, postIds));
          await tx.delete(mediaComments).where(inArray(mediaComments.postId, postIds));
          await tx.delete(mediaPosts).where(eq(mediaPosts.authorId, u.id));
        }

        await tx.delete(notifications).where(eq(notifications.userId, u.id));
        await tx.delete(emailVerificationCodes).where(eq(emailVerificationCodes.userId, u.id));
        await tx.delete(governmentActivationCodes).where(eq(governmentActivationCodes.userId, u.id));
        await tx.update(governmentActivationCodes).set({ consumedByUserId: null }).where(eq(governmentActivationCodes.consumedByUserId, u.id));
        await tx.delete(offlineAuthTokens).where(eq(offlineAuthTokens.userId, u.id));
        await tx.delete(promoCodeRedemptions).where(eq(promoCodeRedemptions.userId, u.id));
        await tx.delete(supportRequests).where(eq(supportRequests.userId, u.id));

        const userThreads = await tx.select({ id: supportThreads.id }).from(supportThreads).where(eq(supportThreads.userId, u.id));
        if (userThreads.length > 0) {
          await tx.delete(supportMessages).where(inArray(supportMessages.threadId, userThreads.map((t) => t.id)));
          await tx.delete(supportThreads).where(eq(supportThreads.userId, u.id));
        }

        await tx.delete(jobApplications).where(eq(jobApplications.userId, u.id));
        await tx.update(jobs).set({ hiredUserId: null }).where(eq(jobs.hiredUserId, u.id));
        await tx.delete(marketTradePositions).where(eq(marketTradePositions.userId, u.id));
        await tx.delete(leverageRequests).where(eq(leverageRequests.userId, u.id));
        await tx.delete(marketOrders).where(eq(marketOrders.userId, u.id));
        await tx.delete(marketPositions).where(eq(marketPositions.userId, u.id));
        await tx.delete(exchangePurchases).where(eq(exchangePurchases.userId, u.id));
        await tx.delete(refundRequests).where(eq(refundRequests.userId, u.id));
        await tx.delete(issuanceVotes).where(eq(issuanceVotes.userId, u.id));
        await tx.delete(issuanceEligibleVoters).where(eq(issuanceEligibleVoters.userId, u.id));
        await tx.delete(companySaleDismissals).where(eq(companySaleDismissals.userId, u.id));
        await tx.delete(marketplaceOrderRatings).where(eq(marketplaceOrderRatings.raterUserId, u.id));
        await tx.delete(marketplaceContractApplications).where(eq(marketplaceContractApplications.applicantUserId, u.id));
        await tx.delete(marketplaceWantedResponses).where(eq(marketplaceWantedResponses.responderUserId, u.id));
        await tx.delete(marketplaceWantedRequests).where(eq(marketplaceWantedRequests.requesterUserId, u.id));

        await tx.update(marketplaceOrders).set({ buyerUserId: null }).where(eq(marketplaceOrders.buyerUserId, u.id));
        await tx.update(marketplaceContracts).set({ awardedToUserId: null }).where(eq(marketplaceContracts.awardedToUserId, u.id));
        await tx.update(invoices).set({ buyerUserId: null }).where(eq(invoices.buyerUserId, u.id));

        const userLoans = await tx.select({ id: loans.id }).from(loans).where(eq(loans.appliedByUserId, u.id));
        if (userLoans.length > 0) {
          const lIds = userLoans.map((l) => l.id);
          await tx.delete(loanActions).where(inArray(loanActions.loanId, lIds));
          await tx.delete(loanPayments).where(inArray(loanPayments.loanId, lIds));
          await tx.delete(loanInstalments).where(inArray(loanInstalments.loanId, lIds));
          await tx.delete(loans).where(eq(loans.appliedByUserId, u.id));
        }

        await tx.delete(companySaleRecords).where(or(eq(companySaleRecords.sellerUserId, u.id), eq(companySaleRecords.buyerUserId, u.id)));
        await tx.delete(companySaleOffers).where(eq(companySaleOffers.ownerUserId, u.id));
        await tx.update(companySaleOffers).set({ offerorUserId: null }).where(eq(companySaleOffers.offerorUserId, u.id));
        await tx.delete(companySaleListings).where(eq(companySaleListings.sellerUserId, u.id));
        await tx.update(companySaleListings).set({ buyerUserId: null }).where(eq(companySaleListings.buyerUserId, u.id));
        await tx
          .update(registrationCodes)
          .set({ usedByUserId: null, recipientEmail: null })
          .where(eq(registrationCodes.usedByUserId, u.id));

        if (ownedCompanyIds.length > 0) {
          await tx.delete(companies).where(inArray(companies.id, ownedCompanyIds));
        }

        // 6. Delete the banned user row
        await tx.delete(users).where(eq(users.id, u.id));

        await recordAudit(tx, {
          action: "BANNED_ACCOUNT_PURGED",
          actorType: "GOVERNMENT",
          actorLabel: "BAN_PURGE_24H",
          targetType: "USER",
          metadata: { sweptAeros: totalSweptForUser },
        });

        return totalSweptForUser;
      });

      purgedUsers += 1;
      sweptAeros += swept;
    } catch (err) {
      console.error(`[ban-purge] Could not fully purge @${candidate.username}:`, err);
      skippedUsernames.push(candidate.username);
    }
  }

  return { purgedUsers, sweptAeros, skippedUsernames };
}
