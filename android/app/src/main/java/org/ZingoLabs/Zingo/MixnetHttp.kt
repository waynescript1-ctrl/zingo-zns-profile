package org.ZingoLabs.Zingo

import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.net.InetSocketAddress
import java.net.Proxy
import java.util.concurrent.TimeUnit

/** The largest response body a mixnet lookup reads. */
internal const val MIXNET_HTTP_MAX_BODY = 64 * 1024

/** The methods a mixnet lookup may use. */
internal val MIXNET_HTTP_METHODS = setOf("GET", "POST")

/** Refuses a request that is not an https GET or POST. */
internal fun checkMixnetRequest(method: String, url: String) {
    require(method in MIXNET_HTTP_METHODS) { "unsupported method $method" }
    require(url.toHttpUrl().isHttps) { "only https goes over the mixnet" }
}

/** Sends one https request through the SOCKS5 endpoint of the Nym proxy, with the hostname resolved at the far end, and returns its status, content type and body as JSON. */
internal fun mixnetHttp(
    socks5: InetSocketAddress,
    method: String,
    url: String,
    headers: JSONObject,
    body: String,
    timeoutMs: Int,
): String {
    checkMixnetRequest(method, url)
    val client = OkHttpClient.Builder()
        .proxy(Proxy(Proxy.Type.SOCKS, socks5))
        .callTimeout(timeoutMs.toLong(), TimeUnit.MILLISECONDS)
        .followRedirects(false)
        .followSslRedirects(false)
        .build()
    val request = Request.Builder().url(url)
    headers.keys().forEach { name -> request.header(name, headers.getString(name)) }
    val payload = if (method == "POST") {
        body.toRequestBody(headers.optString("Content-Type").toMediaTypeOrNull())
    } else {
        null
    }
    request.method(method, payload)
    return client.newCall(request.build()).execute().use { response ->
        val text = response.body?.byteStream()?.use { input ->
            String(input.readNBytesCompat(MIXNET_HTTP_MAX_BODY + 1), Charsets.UTF_8)
        } ?: ""
        JSONObject()
            .put("status", response.code)
            .put("contentType", response.header("Content-Type") ?: "")
            .put("body", text)
            .toString()
    }
}

private fun java.io.InputStream.readNBytesCompat(limit: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    while (out.size() < limit) {
        val read = read(buffer, 0, minOf(buffer.size, limit - out.size()))
        if (read < 0) break
        out.write(buffer, 0, read)
    }
    return out.toByteArray()
}
