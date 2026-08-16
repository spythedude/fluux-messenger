import re

with open('apps/fluux/src-tauri/src/xmpp_proxy/dns.rs', 'r') as f:
    content = f.read()

# Modify resolve_xmpp_server to handle .onion addresses directly
search = '''pub async fn resolve_xmpp_server(domain: &str) -> Result<Vec<XmppEndpoint>, String> {
    let mut endpoints = Vec::new();
    let resolve_started = std::time::Instant::now();'''

replace = '''pub async fn resolve_xmpp_server(domain: &str) -> Result<Vec<XmppEndpoint>, String> {
    let mut endpoints = Vec::new();
    let resolve_started = std::time::Instant::now();

    // Tor .onion addresses cannot be resolved via standard DNS/SRV
    if domain.ends_with(".onion") {
        info!(domain, "Domain is .onion, skipping DNS/SRV resolution and connecting directly via STARTTLS on port 5222");
        endpoints.push(XmppEndpoint {
            host: domain.to_string(),
            port: 5222,
            mode: ConnectionMode::Tcp, // Use STARTTLS as standard for Tor connections
            domain: None,
        });
        return Ok(endpoints);
    }'''

content = content.replace(search, replace)

with open('apps/fluux/src-tauri/src/xmpp_proxy/dns.rs', 'w') as f:
    f.write(content)
