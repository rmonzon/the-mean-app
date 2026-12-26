// Paste each store's link here when the app is out there. Its "Coming soon" then becomes a button.
const APP_STORE_URL = "";
const PLAY_STORE_URL = "";

const PHRASES_URL = "https://rmonzon.github.io/daily-mean-phrases/phrases.json";
const MOODS = ["balloon", "star", "trophy", "cupcake", "flower"];
const SAMPLES = [
  ["balloon", "Follow your heart.", "It has a terrible sense of direction."],
  ["balloon", "You’ve come so far.", "Did you mean to?"],
  ["balloon", "Take a deep breath.", "That’s the hard part of the day done."],
  ["star", "Dream big.", "It’s the only part you finish."],
  ["star", "You light up a room.", "Motion sensors do that."],
  ["trophy", "Everyone is a winner.", "You’re why we say that."],
  ["trophy", "Fortune favors the bold.", "You’re more of an italic."],
  ["cupcake", "Celebrate the small wins.", "There won’t be a size option."],
  ["cupcake", "Good things come to those who wait.", "You’ve been in the wrong line."],
  ["flower", "Every cloud has a silver lining.", "Yours is out of stock."],
];

const $ = (id) => document.getElementById(id);
const today = new Date().toDateString();

function show(character, setup, punchline) {
  $("setup").textContent = setup;
  $("punchline").textContent = punchline;
  $("intro").hidden = true;
  $("phrase").hidden = false;
  $("top").dataset.mood = character;
  $("character").src = `img/${character}.svg`;
  const color = getComputedStyle($("top")).getPropertyValue("--bg").trim();
  document.querySelector("meta[name=theme-color]").content = color;
}

/** Shows today's sample. There is only one, however many times they ask. */
function reveal(index) {
  show(...SAMPLES[index]);
  $("reveal").textContent = "That’s it. One a day.";
  $("reveal").disabled = true;
}

// Private browsing can refuse storage. Then the visitor simply gets another phrase on their next visit.
function savedSample() {
  try {
    const saved = JSON.parse(localStorage.getItem("sample"));
    return saved?.day === today && SAMPLES[saved.index] ? saved.index : null;
  } catch { return null; }
}

$("reveal").addEventListener("click", () => {
  const index = Math.floor(Math.random() * SAMPLES.length);
  try { localStorage.setItem("sample", JSON.stringify({ day: today, index })); } catch {}
  reveal(index);
});

$("figure").addEventListener("click", () => {
  $("figure").classList.remove("poked");
  void $("figure").offsetWidth; // Restarts the animation.
  $("figure").classList.add("poked");
});

const stores = [["iPhone", APP_STORE_URL], ["Android", PLAY_STORE_URL]];
if (stores.some(([, url]) => url)) {
  for (const place of document.querySelectorAll("[data-stores]")) {
    place.replaceChildren(...stores.map(([phone, url]) => {
      const item = document.createElement(url ? "a" : "p");
      if (url) { item.className = "pill"; item.href = url; }
      item.textContent = url ? `Get it for ${phone}` : `Coming soon to ${phone}`;
      return item;
    }));
  }
}

/** A link such as /?p=0042 opens on the phrase that someone shared, then asks the visitor to get the app. */
async function showShared(id) {
  const phrases = await (await fetch(PHRASES_URL, { signal: AbortSignal.timeout(4000) })).json();
  const phrase = phrases.find((each) => each.id === id);
  if (!phrase) throw new Error("No such phrase");
  show(MOODS.includes(phrase.character) ? phrase.character : "balloon", phrase.setup, phrase.punchline);
  $("from").hidden = false;
  $("reveal").hidden = true;
  $("pitch").hidden = false;
  $("explain").hidden = false;
  $("top").classList.add("shared");
}

const shared = new URLSearchParams(location.search).get("p");
const openNormally = () => { const index = savedSample(); if (index !== null) reveal(index); };
if (shared) {
  $("top").classList.add("waiting"); // Keeps the usual headline and button from flashing by first.
  showShared(shared).catch(openNormally).finally(() => $("top").classList.remove("waiting"));
} else openNormally();
