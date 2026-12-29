"use strict";

const { brand, types, area, extras } = window.CLEANING_CONFIG;
const byId = id => document.getElementById(id);
const rubles = new Intl.NumberFormat("ru-RU", { useGrouping: "always" });
const money = amount => rubles.format(amount) + " ₽";
const unitPrice = service => money(service.price) + " за " + service.unit;
const square = value => value + " м²";
const range = byId("range");
const field = byId("area");
const counts = extras.map(() => 0);
let selected = 0;
let size = area.initial;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function icon(id) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + id);
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  return svg;
}

function applyBrand() {
  document.title += " — " + brand.name;
  document.documentElement.style.setProperty("--accent", brand.accent);
  byId("brand").textContent = brand.name;
  byId("tagline").textContent = brand.tagline;
  byId("room").src = brand.photo;
  if (brand.logo) {
    const logo = element("img");
    logo.src = brand.logo;
    logo.alt = "";
    byId("logo").replaceWith(logo);
    document.querySelector('link[rel="icon"]').href = brand.logo;
  }
}

function renderTypes() {
  types.forEach((type, i) => {
    const card = element("label", undefined, "type");
    const input = element("input");
    input.type = "radio";
    input.name = "cleaning";
    input.checked = i === selected;
    input.addEventListener("change", () => {
      selected = i;
      renderBill();
    });
    const image = element("img");
    image.alt = "";
    image.src = type.image;
    const mark = element("span", undefined, "mark");
    mark.append(icon("check"));
    card.append(input, image, element("strong", type.name),
      element("span", money(type.rate) + " / м²", "rate"), mark);
    byId("types").append(card);
    byId("descriptions").append(element("h3", type.name), element("p", type.description));
  });
}

function createExtra(service, i) {
  const card = element("div", undefined, "extra");
  const label = element("div");
  label.append(element("strong", service.name), element("span", unitPrice(service)));
  const stepper = element("div", undefined, "counter");
  const number = element("span");
  const minus = element("button");
  const plus = element("button");
  minus.append(icon("minus"));
  plus.append(icon("plus"));

  function update() {
    const n = counts[i];
    const toggle = service.max === 1;
    card.classList.toggle("active", n > 0);
    minus.hidden = number.hidden = n === 0 || toggle;
    minus.setAttribute("aria-label", "Уменьшить количество — " + service.name + ", сейчас " + n);
    number.textContent = n;
    plus.disabled = !toggle && n >= service.max;
    plus.setAttribute("aria-label", (toggle && n ? "Убрать" : "Добавить") + " — " + service.name + ", сейчас " + n);
    if (toggle) {
      plus.replaceChildren(icon(n ? "check" : "plus"));
      plus.setAttribute("aria-pressed", String(Boolean(n)));
    }
  }

  function change(delta) {
    counts[i] += delta;
    update();
    if (minus.hidden) plus.focus({ preventScroll: true });
    if (plus.disabled) minus.focus({ preventScroll: true });
    renderBill();
  }

  minus.addEventListener("click", () => change(-1));
  plus.addEventListener("click", () => change(service.max === 1 && counts[i] ? -1 : 1));
  stepper.append(minus, number, plus);
  card.append(icon(service.icon || "check"), label, stepper);
  byId("extras").append(card);
  update();
  return update;
}

// Единый набор строк и сумм для экрана и текста заявки.
function calculate() {
  const type = types[selected];
  const base = size * type.rate;
  const rows = [
    ["Тип уборки", type.name],
    ["Площадь", square(size)],
    ["Уборка по " + money(type.rate) + "/м²", money(base)]
  ];
  let total = base;
  extras.forEach((service, i) => {
    if (!counts[i]) return;
    const amount = service.price * counts[i];
    total += amount;
    const detail = counts[i] === 1
      ? unitPrice(service)
      : counts[i] + " × " + unitPrice(service) + " = " + money(amount);
    rows.push([service.name + " × " + counts[i], money(amount), service.name + ": " + detail]);
  });
  if (!counts.some(Boolean)) rows.push(["Доп. услуги", "Не выбраны"]);
  return { rows, total };
}

function renderBill() {
  const { rows, total } = calculate();
  const list = byId("details");
  list.replaceChildren();
  for (const [label, value] of rows) {
    const row = element("div", undefined, "pair");
    row.append(element("dt", label), element("dd", value));
    list.append(row);
  }
  const price = size === null ? "—" : money(total);
  byId("price").textContent = byId("mobile-price").textContent = price;
  byId("generate").disabled = size === null;
  list.hidden = size === null;
}

function setArea(value, typing = false) {
  const valid = Number.isInteger(value) && value >= area.min && value <= area.max;
  size = valid ? value : null;
  if (valid) {
    if (!typing) field.value = value;
    range.value = value;
    const percent = 100 * (value - area.min) / (area.max - area.min);
    range.style.setProperty("--progress", percent + "%");
    range.setAttribute("aria-valuetext", square(value));
  }
  field.setAttribute("aria-invalid", String(!valid));
  byId("area-error").textContent = valid ? "" : "Введите целое число от " + area.min + " до " + area.max + " м².";
  byId("less").disabled = valid && value === area.min;
  byId("more").disabled = valid && value === area.max;
  renderBill();
}

function showRequest() {
  if (size === null) return;
  const { rows, total } = calculate();
  const text = [
    "Заявка на уборку — " + brand.name,
    "Все цены демонстрационные.",
    "",
    ...rows.map(([label, value, detail]) => detail || label + ": " + value),
    "",
    "Итого: " + money(total),
    "",
    "Подскажите, пожалуйста, когда можно провести уборку?"
  ].join("\n").replaceAll("\u00a0", " ");
  byId("message").value = text;
  byId("save").href = "data:text/plain;charset=utf-8," + encodeURIComponent(text);
  byId("status").textContent = "";
  byId("request").showModal();
}

async function copyRequest() {
  const message = byId("message");
  try {
    await navigator.clipboard.writeText(message.value);
    byId("status").textContent = "Заявка скопирована";
  } catch {
    message.focus();
    message.select();
    byId("status").textContent = "Текст выделен. Выберите «Копировать» или нажмите Ctrl+C (⌘C на Mac).";
  }
}

applyBrand();
renderTypes();
const refreshExtras = extras.map(createExtra);
if (!extras.length) byId("extras").parentElement.hidden = true;
range.min = area.min;
range.max = area.max;
byId("min").textContent = square(area.min);
byId("max").textContent = square(area.max);
setArea(area.initial);

range.addEventListener("input", () => setArea(range.valueAsNumber));
field.addEventListener("input", () => {
  setArea(/^\d+$/.test(field.value.trim()) ? Number(field.value) : NaN, true);
});
field.addEventListener("focus", () => field.select());
field.addEventListener("blur", () => { if (size !== null) field.value = size; });
byId("less").onclick = () => setArea(Math.max(area.min, range.valueAsNumber - 1));
byId("more").onclick = () => setArea(Math.min(area.max, range.valueAsNumber + 1));

byId("clear").onclick = () => {
  selected = 0;
  byId("types").querySelector("input").checked = true;
  counts.fill(0);
  refreshExtras.forEach(update => update());
  setArea(area.initial);
};
byId("about").onclick = () => byId("info-dialog").showModal();
byId("generate").onclick = showRequest;
byId("copy-text").onclick = copyRequest;
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});

byId("review").onclick = () => {
  if (size === null) return field.focus();
  byId("summary-title").scrollIntoView({ block: "start" });
};
new IntersectionObserver(([entry]) => {
  byId("mobile-bar").hidden = entry.isIntersecting;
}).observe(byId("generate"));

