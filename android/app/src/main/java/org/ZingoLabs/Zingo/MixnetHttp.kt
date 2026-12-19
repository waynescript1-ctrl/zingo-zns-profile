package org.ZingoLabs.Zingo

import org.json.JSONObject
import java.net.InetSocketAddress
import java.net.Proxy
import java.net.URL
import javax.net.ssl.HttpsURLConnection

/** The largest response body a mixnet lookup reads. */
internal const val MIXNET_HTTP_MAX_BODY = 64 * 1024

/** The methods a mixnet lookup may use. */
internal val MIXNET_HTTP_METHODS = setOf("GET", "POST")

/** Refuses a request that is not an https GET or POST. */
internal fun checkMixnetRequest(method: String, url: String) {
    require(method in MIXNET_HTTP_METHODS) { "unsupported method $method" }
    require(URL(url).protocol == "https") { "only https goes over the mixnet" }
}

/** Sends one https request through the SOCKS5 endpoint of the Nym proxy and returns its status, content type and body as JSON. */
internal fun mixnetHttp(
    socks5: InetSocketAddress,
    method: String,
    url: String,
    headers: JSONObject,
    body: String,
    timeoutMs: Int,
): String {
    checkMixnetRequest(method, url)
    val connection = URL(url).openConnection(Proxy(Proxy.Type.SOCKS, socks5)) as HttpsURLConnection
    try {
        connection.requestMethod = method
        connection.connectTimeout = timeoutMs
        connection.readTimeout = timeoutMs
        connection.instanceFollowRedirects = false
        connection.useCaches = false
        headers.keys().forEach { name -> connection.setRequestProperty(name, headers.getString(name)) }
        if (method == "POST") {
            connection.doOutput = true
            connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
        }
        val status = connection.responseCode
        val stream = if (status >= 400) connection.errorStream else connection.inputStream
        val text = stream?.use { input ->
            val bytes = input.readNBytesCompat(MIXNET_HTTP_MAX_BODY + 1)
            String(bytes, Charsets.UTF_8)
        } ?: ""
        return JSONObject()
            .put("status", status)
            .put("contentType", connection.contentType ?: "")
            .put("body", text)
            .toString()
    } finally {
        connection.disconnect()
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
