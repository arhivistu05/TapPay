(function () {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token') || '';

    // Scoatem tokenul din bara de adrese (istoric, capturi de ecran)
    if (window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname);
    }

    const sections = {
        checking: document.getElementById('checking'),
        invalid: document.getElementById('invalid'),
        form: document.getElementById('form'),
        done: document.getElementById('done')
    };

    const passwordInput = document.getElementById('password');
    const confirmInput = document.getElementById('confirm');
    const errorBox = document.getElementById('error');
    const submitButton = document.getElementById('submit');

    function show(name) {
        Object.keys(sections).forEach((key) => {
            sections[key].hidden = key !== name;
        });
    }

    function showError(message) {
        errorBox.textContent = message;
        errorBox.hidden = !message;
    }

    async function verify() {
        if (!token) {
            show('invalid');
            return;
        }

        try {
            const response = await fetch(
                '/api/auth/reset-password/verify?token=' + encodeURIComponent(token)
            );
            const data = await response.json();

            show(data.valid ? 'form' : 'invalid');

            if (data.valid) {
                passwordInput.focus();
            }
        } catch {
            show('invalid');
        }
    }

    sections.form.addEventListener('submit', async (event) => {
        event.preventDefault();
        showError('');

        const password = passwordInput.value;

        if (password.length < 8) {
            showError('The password must have at least 8 characters.');
            return;
        }

        if (password !== confirmInput.value) {
            showError('The passwords do not match.');
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = 'Saving…';

        try {
            const response = await fetch('/api/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, password })
            });
            const data = await response.json();

            if (response.ok) {
                show('done');
                return;
            }

            if (/invalid or has expired/i.test(data.message || '')) {
                show('invalid');
                return;
            }

            showError(data.message || 'Could not reset the password.');
        } catch {
            showError('Could not reach the server. Please try again.');
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'Reset password';
        }
    });

    verify();
})();
