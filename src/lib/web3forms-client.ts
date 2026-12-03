"use client";

export interface Web3FormsSubmissionPayload {
  accessKey: string;
  subject: string;
  fromName: string;
  email: string;
  message: string;
}

export interface Web3FormsClientResult {
  delivered: boolean;
  messageId: string | null;
  error: string | null;
}

/**
 * Dispatches a form submission directly from the browser to Web3Forms.
 * Web3Forms Free Plan blocks server-side/cloud-IP requests with HTTP 403,
 * so browser-originated submissions are required for reliable delivery.
 */
export async function submitToWeb3FormsClient(
  payload: Web3FormsSubmissionPayload,
): Promise<Web3FormsClientResult> {
  const accessKey = payload.accessKey.trim();
  if (!accessKey) {
    return {
      delivered: false,
      messageId: null,
      error: "Web3Forms access key is not configured.",
    };
  }

  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        access_key: accessKey,
        subject: payload.subject,
        from_name: payload.fromName,
        email: payload.email,
        replyto: payload.email,
        botcheck: false,
        message: payload.message,
      }),
    });

    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
    } | null;

    if (res.ok && json?.success === true) {
      return {
        delivered: true,
        messageId: json.message ?? "OK",
        error: null,
      };
    }

    return {
      delivered: false,
      messageId: null,
      error: json?.message || `HTTP ${res.status}: ${res.statusText}`,
    };
  } catch (err: unknown) {
    return {
      delivered: false,
      messageId: null,
      error: err instanceof Error ? err.message : "Network request failed",
    };
  }
}
