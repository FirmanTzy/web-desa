const newsForm = document.getElementById("newsForm");
const newsList = document.getElementById("newsList");
const formMessage = document.getElementById("formMessage");
const dashboardMessage = document.getElementById("dashboardMessage");
const saveNewsButton = document.getElementById("saveNewsButton");
const cancelEditButton = document.getElementById("cancelEditButton");
const formTitle = document.getElementById("formTitle");
let newsItems = [];

async function requestApi(url, options) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
  });
  const result = response.status === 204 ? null : await response.json();

  if (response.status === 401) {
    window.location.replace("/admin/login");
    throw new Error("Sesi berakhir. Silakan masuk kembali.");
  }
  if (!response.ok) throw new Error((result && result.error) || "Permintaan gagal.");
  return result;
}

function showMessage(element, message, isError) {
  element.textContent = message;
  element.className = isError ? "form-message is-error" : "form-message is-success";
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(value));
}

function renderNews() {
  newsList.replaceChildren();
  document.getElementById("newsCount").textContent = String(newsItems.length);
  document.getElementById("newsListCount").textContent = `${newsItems.length} konten`;
  document.getElementById("latestUpdate").textContent = newsItems.length
    ? formatDate(newsItems[0].updated_at)
    : "Belum ada konten";

  if (newsItems.length === 0) {
    newsList.append(makeElement("p", "admin-empty-state", "Belum ada berita. Gunakan formulir untuk menerbitkan konten pertama."));
    return;
  }

  for (const item of newsItems) {
    const article = makeElement("article", "admin-news-item");
    const copy = makeElement("div", "admin-news-copy");
    const meta = makeElement("div", "news-item-meta");
    meta.append(
      makeElement("span", "news-category-tag", item.category),
      makeElement("time", "news-item-date", formatDate(item.created_at)),
    );
    copy.append(meta, makeElement("h3", "", item.title), makeElement("p", "", item.summary));

    const actions = makeElement("div", "news-item-actions");
    const editButton = makeElement("button", "admin-button admin-button-small admin-button-secondary", "Ubah");
    editButton.type = "button";
    editButton.dataset.action = "edit";
    editButton.dataset.id = String(item.id);
    const deleteButton = makeElement("button", "admin-button admin-button-small admin-button-danger", "Hapus");
    deleteButton.type = "button";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = String(item.id);
    actions.append(editButton, deleteButton);
    article.append(copy, actions);
    newsList.append(article);
  }
}

async function loadNews() {
  newsItems = await requestApi("/api/admin/news");
  renderNews();
}

function resetForm() {
  newsForm.reset();
  delete newsForm.dataset.editingId;
  formTitle.textContent = "Tulis berita atau agenda";
  saveNewsButton.textContent = "Terbitkan berita";
  cancelEditButton.hidden = true;
  formMessage.textContent = "";
  formMessage.className = "form-message";
}

function beginEdit(item) {
  newsForm.elements.title.value = item.title;
  newsForm.elements.category.value = item.category;
  newsForm.elements.summary.value = item.summary;
  newsForm.dataset.editingId = String(item.id);
  formTitle.textContent = "Ubah konten";
  saveNewsButton.textContent = "Simpan perubahan";
  cancelEditButton.hidden = false;
  formMessage.textContent = "";
  document.getElementById("newsTitle").focus();
}

newsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveNewsButton.disabled = true;
  formMessage.className = "form-message";
  formMessage.textContent = "";
  const formData = new FormData(newsForm);
  const payload = {
    title: formData.get("title"),
    category: formData.get("category"),
    summary: formData.get("summary"),
  };
  const id = newsForm.dataset.editingId;

  try {
    await requestApi(id ? `/api/admin/news/${id}` : "/api/admin/news", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    resetForm();
    showMessage(formMessage, id ? "Perubahan berhasil disimpan." : "Berita berhasil diterbitkan.", false);
    await loadNews();
  } catch (error) {
    showMessage(formMessage, error.message, true);
  } finally {
    saveNewsButton.disabled = false;
  }
});

cancelEditButton.addEventListener("click", resetForm);

newsList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const item = newsItems.find((news) => news.id === Number(button.dataset.id));
  if (!item) return;

  if (button.dataset.action === "edit") {
    beginEdit(item);
    return;
  }

  if (!window.confirm(`Hapus "${item.title}"? Tindakan ini tidak dapat dibatalkan.`)) return;
  button.disabled = true;
  try {
    await requestApi(`/api/admin/news/${item.id}`, { method: "DELETE" });
    showMessage(dashboardMessage, "Berita berhasil dihapus.", false);
    await loadNews();
  } catch (error) {
    showMessage(dashboardMessage, error.message, true);
    button.disabled = false;
  }
});

document.getElementById("logoutButton").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await requestApi("/api/admin/logout", { method: "POST" });
    window.location.replace("/admin/login");
  } catch (error) {
    showMessage(dashboardMessage, error.message, true);
    button.disabled = false;
  }
});

async function initializeDashboard() {
  try {
    const session = await requestApi("/api/admin/session");
    if (!session.authenticated) {
      window.location.replace("/admin/login");
      return;
    }
    document.getElementById("adminUsername").textContent = session.username;
    await loadNews();
  } catch (error) {
    showMessage(dashboardMessage, error.message, true);
  }
}

initializeDashboard();
