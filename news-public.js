const featuredNews = document.getElementById("featuredNews");
const newsStack = document.getElementById("newsStack");
const agendaDisclaimer = document.getElementById("agendaDisclaimer");

function makeNode(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function formatDay(value) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit" }).format(new Date(value));
}

function formatDate(value) {
  return new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric" }).format(new Date(value));
}

function renderFeatured(item) {
  const content = makeNode("div", "news-feature-content");
  content.append(
    makeNode("span", "news-category", `${item.category} · ${formatDate(item.created_at)}`),
    makeNode("h3", "", item.title),
    makeNode("p", "", item.summary),
  );
  featuredNews.replaceChildren(content);
}

function renderNewsItem(item) {
  const article = makeNode("article", "news-item");
  const date = makeNode("div", "news-date");
  date.append(
    makeNode("strong", "", formatDay(item.created_at)),
    makeNode("span", "", item.category),
  );
  const content = makeNode("div");
  content.append(
    makeNode("h3", "", item.title),
    makeNode("p", "", item.summary),
  );
  article.append(date, content);
  return article;
}

async function loadPublishedNews() {
  if (window.location.protocol === "file:") return;

  try {
    const response = await fetch("/api/news", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Server berita tidak dapat dijangkau.");
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error("Format daftar berita tidak valid.");
    if (items.length === 0) return;

    renderFeatured(items[0]);
    newsStack.replaceChildren(...items.slice(1).map(renderNewsItem));
    agendaDisclaimer.textContent = "Berita dan agenda terbaru dikelola oleh admin Desa Kunjorowesi.";
  } catch (error) {
    agendaDisclaimer.textContent = "Berita terbaru belum dapat dimuat. Silakan coba beberapa saat lagi.";
    console.error(error);
  }
}

loadPublishedNews();
