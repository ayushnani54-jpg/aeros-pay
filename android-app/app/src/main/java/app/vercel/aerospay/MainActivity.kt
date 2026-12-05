package app.vercel.aerospay

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

class MainActivity : AppCompatActivity() {

    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var webView: WebView

    private val appHost = "aerospay.vercel.app"
    private val appUrl = "https://$appHost/"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        val isDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES

        swipeRefresh = SwipeRefreshLayout(this).apply {
            setColorSchemeColors(
                if (isDark) Color.parseColor("#F4F4F5") else Color.parseColor("#111111"),
                Color.parseColor("#71717A")
            )
            setProgressBackgroundColorSchemeColor(
                if (isDark) Color.parseColor("#121215") else Color.parseColor("#FFFFFF")
            )
        }

        webView = WebView(this).apply {
            setBackgroundColor(if (isDark) Color.parseColor("#09090B") else Color.parseColor("#FFFFFF"))
            overScrollMode = View.OVER_SCROLL_NEVER
        }

        swipeRefresh.addView(webView)
        setContentView(swipeRefresh)

        ViewCompat.setOnApplyWindowInsetsListener(swipeRefresh) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        // Persist cookies and sessions across app restarts
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = false
            displayZoomControls = false
            setSupportMultipleWindows(false)
            userAgentString = "$userAgentString AerosPayAndroid/6.3.7"
        }

        // Only allow pull-to-refresh when WebView is scrolled to the very top
        swipeRefresh.setOnChildScrollUpCallback { _, _ -> webView.scrollY > 0 }
        swipeRefresh.setOnRefreshListener {
            webView.reload()
        }

        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url
                if (url.host == appHost) {
                    return false
                }
                startActivity(Intent(Intent.ACTION_VIEW, url))
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                super.onPageFinished(view, url)
                swipeRefresh.isRefreshing = false
                CookieManager.getInstance().flush()
            }

            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: WebResourceError
            ) {
                if (!request.isForMainFrame) return
                swipeRefresh.isRefreshing = false
                val bg = if (isDark) "#09090B" else "#FFFFFF"
                val fg = if (isDark) "#F4F4F5" else "#111111"
                val muted = if (isDark) "#A1A1AA" else "#6B6B6B"
                val html = """
                    <!doctype html>
                    <html>
                    <head>
                      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                      <style>
                        body { margin:0; font-family:system-ui,-apple-system,sans-serif; background:$bg; color:$fg; display:flex; min-height:100vh; align-items:center; justify-content:center; padding:24px; text-align:center; }
                        .box { max-width:340px; }
                        h1 { font-size:20px; margin:0 0 8px; }
                        p { font-size:14px; color:$muted; margin:0 0 20px; line-height:1.5; }
                        button { background:$fg; color:$bg; border:none; border-radius:12px; padding:12px 24px; font-size:14px; font-weight:600; cursor:pointer; }
                      </style>
                    </head>
                    <body>
                      <div class="box">
                        <h1>No Internet Connection</h1>
                        <p>Aeros Pay requires an active internet connection to sync with the sovereign ledger.</p>
                        <button onclick="window.location.href='$appUrl'">Retry Connection</button>
                      </div>
                    </body>
                    </html>
                """.trimIndent()
                view.loadDataWithBaseURL(appUrl, html, "text/html", "utf-8", null)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        val initialUrl = intent?.data?.takeIf { it.host == appHost }?.toString() ?: appUrl
        webView.loadUrl(initialUrl)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val uri: Uri? = intent.data
        if (uri != null && uri.host == appHost) {
            webView.loadUrl(uri.toString())
        }
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onStop() {
        super.onStop()
        CookieManager.getInstance().flush()
    }
}
