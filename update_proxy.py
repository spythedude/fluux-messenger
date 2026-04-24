import re

with open('apps/fluux/src-tauri/src/xmpp_proxy/mod.rs', 'r') as f:
    content = f.read()

# Add tokio_socks to the try_connect_endpoint function

search = '''async fn try_connect_endpoint(
    endpoint: &XmppEndpoint,
) -> Result<tokio_rustls::client::TlsStream<TcpStream>, String> {'''

replace = '''async fn try_connect_endpoint(
    endpoint: &XmppEndpoint,
) -> Result<tokio_rustls::client::TlsStream<TcpStream>, String> {
    let is_onion = endpoint.host.ends_with(".onion");

    // Connect to the TCP stream, either directly or via SOCKS5 proxy
    let connect_tcp = async || -> Result<TcpStream, String> {
        if is_onion {
            info!(host = %endpoint.host, port = endpoint.port, "Connecting to .onion domain via local SOCKS5 proxy on 127.0.0.1:9050");
            tokio::time::timeout(
                TCP_CONNECT_TIMEOUT,
                tokio_socks::tcp::Socks5Stream::connect(("127.0.0.1", 9050), (endpoint.host.as_str(), endpoint.port)),
            )
            .await
            .map_err(|_| {
                format!(
                    "SOCKS5 connect timed out after {}s to {}:{}",
                    TCP_CONNECT_TIMEOUT.as_secs(),
                    endpoint.host,
                    endpoint.port
                )
            })?
            .map_err(|e| {
                format!(
                    "SOCKS5 connect failed to {}:{} via 127.0.0.1:9050: {}",
                    endpoint.host, endpoint.port, e
                )
            })
            .map(|stream| stream.into_inner())
        } else {
            tokio::time::timeout(
                TCP_CONNECT_TIMEOUT,
                TcpStream::connect(format!("{}:{}", endpoint.host, endpoint.port)),
            )
            .await
            .map_err(|_| {
                format!(
                    "TCP connect timed out after {}s to {}:{}",
                    TCP_CONNECT_TIMEOUT.as_secs(),
                    endpoint.host,
                    endpoint.port
                )
            })?
            .map_err(|e| {
                format!(
                    "TCP connect failed to {}:{}: {}",
                    endpoint.host, endpoint.port, e
                )
            })
        }
    };'''

content = content.replace(search, replace)

search2 = '''    match endpoint.mode {
        ConnectionMode::Tcp => {
            let tcp_stream = tokio::time::timeout(
                TCP_CONNECT_TIMEOUT,
                TcpStream::connect(format!("{}:{}", endpoint.host, endpoint.port)),
            )
            .await
            .map_err(|_| {
                format!(
                    "TCP connect timed out after {}s to {}:{}",
                    TCP_CONNECT_TIMEOUT.as_secs(),
                    endpoint.host,
                    endpoint.port
                )
            })?
            .map_err(|e| {
                format!(
                    "TCP connect failed to {}:{} (STARTTLS): {}",
                    endpoint.host, endpoint.port, e
                )
            })?;
            info!(host = %endpoint.host, port = endpoint.port, "Connected (TCP), performing STARTTLS");'''

replace2 = '''    match endpoint.mode {
        ConnectionMode::Tcp => {
            let tcp_stream = connect_tcp().await?;
            info!(host = %endpoint.host, port = endpoint.port, "Connected (TCP/SOCKS5), performing STARTTLS");'''

content = content.replace(search2, replace2)

search3 = '''        ConnectionMode::DirectTls => {
            let tcp_stream = tokio::time::timeout(
                TCP_CONNECT_TIMEOUT,
                TcpStream::connect(format!("{}:{}", endpoint.host, endpoint.port)),
            )
            .await
            .map_err(|_| {
                format!(
                    "TCP connect timed out after {}s to {}:{}",
                    TCP_CONNECT_TIMEOUT.as_secs(),
                    endpoint.host,
                    endpoint.port
                )
            })?
            .map_err(|e| {
                format!(
                    "TCP connect failed to {}:{} (direct TLS): {}",
                    endpoint.host, endpoint.port, e
                )
            })?;

            let tls_stream = upgrade_to_tls(tcp_stream, endpoint.tls_name()).await?;'''

replace3 = '''        ConnectionMode::DirectTls => {
            let tcp_stream = connect_tcp().await?;

            let tls_stream = upgrade_to_tls(tcp_stream, endpoint.tls_name()).await?;'''

content = content.replace(search3, replace3)

with open('apps/fluux/src-tauri/src/xmpp_proxy/mod.rs', 'w') as f:
    f.write(content)
