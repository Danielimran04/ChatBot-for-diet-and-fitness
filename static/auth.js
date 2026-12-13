const notice = document.getElementById('auth-notice');
const params = new URLSearchParams(location.search);
if (params.has('error')) {
    notice.textContent = params.get('error'); notice.hidden = false;
} else if (params.has('registered')) {
    notice.textContent = 'Account created. Log in to start your next chapter.'; notice.hidden = false;
}
const form = document.querySelector('form');
form.addEventListener('submit', event => {
    const password = document.getElementById('password');
    const confirm = document.getElementById('confirm_password');
    if (confirm && password.value !== confirm.value) {
        event.preventDefault(); notice.textContent = 'Passwords do not match.'; notice.hidden = false; confirm.focus(); return;
    }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true; button.textContent = 'Please wait…';
});
