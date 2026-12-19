const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const loginButton = document.getElementById("loginButton");

fetch("/api/admin/session", { credentials: "same-origin" })
  .then((response) => response.json())
  .then((session) => {
    if (session.authenticated) window.location.replace("/admin/dashboard");
  })
  .catch(() => {
    loginMessage.textContent = "Tidak dapat menghubungi server. Pastikan aplikasi sedang berjalan.";
    loginMessage.classList.add("is-error");
  });

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "";
  loginMessage.className = "form-message";
  loginButton.disabled = true;
  loginButton.textContent = "Memeriksa akun...";

  const formData = new FormData(loginForm);
  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: formData.get("username"),
        password: formData.get("password"),
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Gagal masuk. Silakan coba lagi.");
    window.location.assign("/admin/dashboard");
  } catch (error) {
    loginMessage.textContent = error.message || "Tidak dapat menghubungi server.";
    loginMessage.classList.add("is-error");
    loginButton.disabled = false;
    loginButton.innerHTML = 'Masuk dengan aman <span aria-hidden="true">→</span>';
  }
});
