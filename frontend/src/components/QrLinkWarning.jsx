const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

function isLocal(url) {
    try {
        return LOCAL_HOSTS.includes(new URL(url).hostname);
    } catch {
        return false;
    }
}

// Un cod QR catre localhost se deschide doar pe acest calculator:
// pe telefon, "localhost" inseamna chiar telefonul.
function QrLinkWarning({ url }) {
    if (!url || !isLocal(url)) {
        return null;
    }

    return (
        <p className="qr-warning" role="status">
            This QR code points to localhost, so it only opens on this
            computer. To scan it with a phone, start TapPay with
            start-global.bat.
        </p>
    );
}

export default QrLinkWarning;
