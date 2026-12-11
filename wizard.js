const card = document.querySelector("#kpi-card");
const wizard = card.querySelector(".wizard");
const popup = card.querySelector("dialog");
const save = card.querySelector(".save");
const fields = [...card.querySelectorAll(".card-header input")];

const sum = "Сумма";
const average = "Среднее";
const bounds = ["Минимальное", "Максимальное"];
const formats = {
  "Деньги": { totals: [sum, average], scale: ["Полный", "Тыс", "Млн"] },
  "Число": { totals: [sum, average, ...bounds], scale: ["Полный", "Тыс", "Млн"] },
  "Процент": { totals: [average, ...bounds] },
  "Время": { totals: [sum, average, ...bounds] },
  "Логический (да/нет)": { totals: ["Последнее"] },
};

const steps = [
  { key: "importance", title: "Значимость", options: ["Ключевой", "Обычный", "Вспомогательный"], details: [
    "Наиболее важный показатель. Участвует при расчете результативности по схеме мотивации.",
    "Может иметь плановое значение. Влияет на результативность, если используется для расчета ключевого показателя.",
    "Используется для доп. расчетов. Пользователь без прав не увидит этот показатель.",
  ], advance: true },
  { key: "format", title: "Формат" },
  { key: "trend", title: "Тренд", options: ["Больше", "Меньше"], icons: ["trend-up", "trend-down"], note: "Лучше, когда значение показателя", advance: true },
  { key: "period", title: "Период учета", pending: "Период расчета", options: ["Месяц", "День"], advance: true },
  { key: "plan", title: "План" },
  { key: "audience", title: "Кому", pending: "Кому рассчитываем", options: ["Сотрудникам и подразделениям", "Подразделениям"], advance: true },
  { key: "calculation", title: "Расчет", options: ["Сумма показателей", "По счетчику", "По формуле"] },
  { key: "period-totals", title: "Итоги", pending: "По периодам", advance: true },
  { key: "department", title: "По отделу", advance: true },
  { key: "payroll", title: "В зарплату", options: ["Не брать", "Брать по виду НУ"] },
];

const menuWidths = { importance: 430, format: 370, trend: 166, period: 170, audience: 310, calculation: 293, "period-totals": 170, department: 308, payroll: 313 };
const values = new Map([["format", "Деньги"], ["scale", "Полный"], ["payroll", "Не брать"]]);
let current = "importance";
let finished = false;
let saved = false;
let periodLocked = false;
let editFromResult = false;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, className, onClick) {
  const control = el("button", className, text);
  control.type = "button";
  control.addEventListener("click", onClick);
  return control;
}

function imageIcon(name) {
  const icon = el("img", "menu-icon-image");
  icon.src = "assets/" + name + ".svg";
  icon.alt = "";
  return icon;
}

function actionIcon(name) {
  const icon = el("span", "action-glyph " + name);
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function iconButton(label, icon, className, onClick) {
  const control = button("", className, onClick);
  control.setAttribute("aria-label", label);
  control.title = label;
  control.append(icon);
  return control;
}

function availableSteps() {
  return steps.filter(({ key }) =>
    (key !== "department" || ((!values.has("audience") || values.get("audience") === "Сотрудникам и подразделениям") && values.get("calculation") !== "По счетчику")) &&
    (key !== "trend" || values.get("format") !== "Логический (да/нет)"));
}

const formulaTotals = [sum, average, ...bounds, "Последнее"];

function periodTotals(settings = values) {
  // Figma: «Итоги/Набор пунктов по периодам» switches to «Формула» only for this pair.
  if (settings.get("audience") === "Сотрудникам и подразделениям" &&
      settings.get("calculation") === "По формуле") return formulaTotals;
  return formats[settings.get("format")].totals;
}

function periodLabel() {
  return values.get("period") === "День" ? "По периодам больше дня" : "По периодам больше месяца";
}

function setFormat(value, settings = values) {
  settings.set("format", value);
  const format = formats[value];
  if (!format.scale?.includes(settings.get("scale"))) {
    settings.delete("scale");
    if (format.scale) settings.set("scale", format.scale[0]);
  }
  if (value === "Логический (да/нет)") settings.delete("trend");
}

function continueFrom() {
  if (editFromResult) {
    current = availableSteps().find(({ key }) => key !== "plan" && !values.has(key))?.key ?? null;
    if (!current) editFromResult = false;
  } else {
    const available = availableSteps();
    current = available[available.findIndex(({ key }) => key === current) + 1]?.key ?? null;
  }
  finished = current === null;
  render(true);
}

function goTo(key) {
  editFromResult ||= finished;
  finished = false;
  saved = false;
  current = key;
  render(true);
}

function updateChoice(step, value) {
  values.set(step.key, value);
  if (step.key === "audience" && value !== "Сотрудникам и подразделениям" ||
      step.key === "calculation" && value === "По счетчику") values.delete("department");
  if (step.advance) {
    continueFrom();
  } else {
    render(false, step.key, value);
  }
}

function choices(key, options, change, details = [], icons = [], selection = values) {
  const group = el("fieldset", "choices");
  group.setAttribute("aria-label", key === "scale" ? "Единицы" : steps.find((step) => step.key === key).title);
  for (const [index, value] of options.entries()) {
    const label = el("label", "option");
    const input = el("input");
    input.type = "radio";
    input.name = key;
    input.value = value;
    input.checked = selection.get(key) === value;
    input.addEventListener("click", () => change(value));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") input.click();
    });
    const caption = el("span");
    if (icons[index]) caption.append(actionIcon(icons[index]));
    if (details[index]) {
      caption.append(el("strong", "choice-title", value), el("small", "", details[index]));
    } else {
      caption.append(el("span", "choice-title", value));
    }
    label.append(input, caption);
    group.append(label);
  }
  return group;
}

// The prototype keeps the selected row separate from its changing caption.
function departmentOptions() {
  const total = values.get("period-totals");
  const employeeLabel = total === sum ? "Сумма по сотрудникам" : total;
  const summary = bounds.includes(total) || total === "Последнее" ? total + " по сотрудникам" : employeeLabel;
  return [
    { key: "method", label: values.get("calculation"), detail: "Правило расчета указано в шаге “Расчет”" },
    { key: "employees", label: employeeLabel, summary },
    { key: "off", label: "Не рассчитывать" },
  ];
}

function stepChoices(step, change) {
  if (step.key === "department") {
    const items = departmentOptions();
    const labels = items.map(item => item.label);
    const selected = items.find(item => item.key === values.get(step.key));
    const group = choices(step.key, labels, label => change(items[labels.indexOf(label)].key),
      items.map(item => item.detail), [], new Map([[step.key, selected?.label]]));
    group.classList.add("department-options");
    return group;
  }
  return choices(step.key, step.key === "period-totals" ? periodTotals() : step.options, change, step.details, step.icons);
}

function formatControls(refresh, selection = values) {
  const columns = el("div", "format-columns");
  columns.append(choices("format", Object.keys(formats), (value) => {
    setFormat(value, selection);
    refresh("format", value);
  }, [], [], selection));
  const { scale } = formats[selection.get("format")];
  if (scale) {
    const right = el("div", "suboptions");
    right.append(choices("scale", scale, (value) => {
      selection.set("scale", value);
      refresh("scale", value);
    }, [], [], selection));
    columns.append(right);
  }
  return columns;
}

function textField(key, label, className = "method-input", type = "text") {
  const input = el("input", className);
  input.type = type;
  input.value = values.get(key) ?? "";
  input.placeholder = type === "number" ? "0" : label;
  input.setAttribute("aria-label", label);
  input.addEventListener("input", () => values.set(key, input.value));
  return input;
}

function dialog(title, content) {
  popup.setAttribute("aria-label", title);
  const bar = el("div", "popup-title");
  const anchored = popup.classList.contains("anchored-menu");
  const file = anchored ? "importance-close" : popup.classList.contains("picker-popup") ? "close" : "panel-close-link";
  const close = iconButton("Закрыть", imageIcon(file), "text-button popup-close", () => popup.close());
  bar.append(el("strong", "", title), close);
  popup.replaceChildren(bar, content);
  if (!popup.open) {
    popup.tabIndex = -1;
    popup.showModal();
    popup.focus({ preventScroll: true });
  }
}

const pickerSources = {
  accrual: {
    title: "Виды начислений/удержаний", placeholder: "Найти", groups: [
      { title: "Основные начисления", code: "Начисления", rows: [["Оплата по KPI", "Премия_KPI"], ["Бонус по табелю", "КАДРДОК"]] },
      { title: "Дополнительные начисления", code: "Доп начисл", rows: [], collapsed: true },
    ],
  },
};

function openPicker(kind) {
  const dataKey = kind;
  const source = pickerSources[kind];
  const body = el("div", "picker-body");
  const search = el("input", "picker-search");
  search.type = "search";
  search.placeholder = source.placeholder;
  search.setAttribute("aria-label", source.placeholder);
  const list = el("div", "picker-list");
  const selected = new Set((values.get(dataKey) || "").split(", ").filter(Boolean));
  const commit = (value) => {
    values.set(dataKey, value);
    popup.close();
    render();
  };
  const apply = iconButton("Подтвердить выбор", imageIcon("menu-check"), "confirm-icon", () => commit([...selected].join(", ")));
  apply.hidden = !source.multiple;
  const redraw = () => {
    const query = search.value.trim().toLocaleLowerCase("ru");
    list.replaceChildren();
    for (const group of source.groups) {
      const found = group.rows.filter((row) => row.join(" ").toLocaleLowerCase("ru").includes(query));
      if (query && !found.length) continue;
      const section = el("details", "picker-group");
      section.open = !group.collapsed || Boolean(query);
      const heading = el("summary", "");
      heading.append(el("span", "", group.title), el("small", "", group.code || ""));
      section.append(heading);
      for (const [name, code] of found) {
        const option = button("", "picker-row", () => {
          if (!source.multiple) {
            commit(name);
            return;
          }
          if (selected.has(name)) selected.delete(name);
          else selected.add(name);
          option.setAttribute("aria-pressed", String(selected.has(name)));
          apply.title = "Отмечено " + selected.size;
        });
        option.append(el("span", "", name), el("small", "", code));
        if (source.multiple) option.setAttribute("aria-pressed", String(selected.has(name)));
        section.append(option);
      }
      list.append(section);
    }
  };
  search.addEventListener("input", redraw);
  body.append(search, list);
  redraw();
  popup.classList.add("picker-popup");
  dialog(source.title, body);
  directoryFrame("accrual-directory");
  popup.querySelector(".popup-close").before(apply);
  popup.addEventListener("close", () => popup.classList.remove("picker-popup"), { once: true });
  search.focus({ preventScroll: true });
}

function planDetails(event) {
  const sections = [
    ["Добавить пороговое значение", [
      ["Точка отсчета", "Результат, хуже которого значение быть не может", "danger"],
      ["Критическое значение", "От этого значения будем считать результативность сотрудника", "critical"],
      ["Предел мечтаний", "Результат, лучше которого значение быть не может", "accent"],
    ]],
    ["Детализировать значения", [["По сотрудникам"], ["По должностям"]]],
  ];
  const menu = el("div", "plan-menu");
  for (const [name, options] of sections) {
    menu.append(el("h3", "", name));
    for (const [title, description, kind] of options) {
      const option = button("", "option", () => {
        const returnTo = () => kind ? openThresholds(title) : openPlanPanel(title);
        popup.addEventListener("close", returnTo, { once: true });
        popup.close();
      });
      if (kind) option.classList.add("threshold-option", kind);
      const caption = el("span");
      caption.append(el("strong", "choice-title", title));
      if (description) caption.append(el("small", "", description));
      option.append(caption);
      menu.append(option);
    }
  }
  anchoredMenu("Детализировать значения", menu, event.currentTarget, 426, "plan-details-menu");
}

function openThresholds(title) {
  const names=["Точка отсчета","Критическое значение","Предел мечтаний"];
  const draft=new Map((values.get("thresholds")||[]).map(([k,v])=>[k,{...v}]));
  if(!draft.has(title))draft.set(title,{name:title,amount:""});
  let plan=values.get("plan")||"";
  const layout=el("div","threshold-layout"),chart=el("div","threshold-preview"),rows=el("div","threshold-table");
  const drawChart=()=>{
    chart.replaceChildren(el("div","threshold-track"));
    for(const [i,[key,entry]] of [...draft,["План",{amount:plan}]].entries()){
      const pct=key==="План"?100:Number(plan)!==0&&entry.amount?Math.round(100*entry.amount/plan):null;
      const marker=el("span","threshold-marker");marker.dataset.kind=key;
      marker.style.left=(key==="План"?79:pct===null?Math.min(65,23+i*16):Math.min(97,Math.max(2,79*pct/100)))+"%";
      marker.append(el("b","",entry.amount),el("small","",pct===null?"":pct+"%"));chart.append(marker);
    }
  };
  const draw=()=>{
    rows.replaceChildren();drawChart();
    for(const [key,entry] of [...draft,["План",{name:"План",amount:plan}]]){
      const row=el("div","threshold-entry");row.dataset.kind=key;
      const label=el("input"),amount=el("input"),percent=el("span","threshold-percent");
      label.setAttribute("aria-label","Название порога");label.value=entry.name;label.readOnly=key==="План";
      amount.type="number";amount.step="any";amount.setAttribute("aria-label",key);amount.value=entry.amount;
      const refreshPercent=()=>{percent.textContent=key==="План"?"100 %":Number(plan)!==0&&entry.amount?Math.round(100*entry.amount/plan)+" %":"%";};
      refreshPercent();
      label.oninput=()=>{entry.name=label.value;};
      amount.oninput=()=>{if(key==="План")plan=amount.value;else entry.amount=amount.value;drawChart();for(const update of rows.querySelectorAll(".threshold-entry"))update.refreshPercent();};
      row.refreshPercent=refreshPercent;row.append(label,amount,percent);
      if(key!=="План")row.append(iconButton("Удалить порог",imageIcon("panel-close-link"),"text-button",()=>{draft.delete(key);draw();}));
      rows.append(row);
    }
  };
  const add=button("+","calc-add threshold-add",()=>{
    const menu=overlay("Добавить пороговое значение","scheme-menu",add);
    for(const name of names.filter(k=>!draft.has(k)))menu.body.append(button(name,"text-button",()=>{draft.set(name,{name,amount:""});draw();menu.panel.close();}));
  });
  add.setAttribute("aria-label","Добавить пороговое значение");
  layout.append(chart,rows,add);draw();
  popup.classList.add("threshold-popup");dialog("Пороги",layout);
  const apply=iconButton("Применить пороги",imageIcon("menu-check"),"confirm-icon",()=>{
    values.set("thresholds",[...draft]);values.set("plan",plan);saved=false;popup.close();render();
  });
  popup.querySelector(".popup-close").before(apply);
  popup.addEventListener("close",()=>popup.classList.remove("threshold-popup"),{once:true});
}

function openPlanPanel(detail) {
  const content = el("div", "plan-panel");
  if (detail) content.append(el("p", "", detail));
  for (const title of ["План", "Ставка"]) {
    const label = el("label", "field-with-label");
    label.append(el("span", "", title), textField(title === "План" ? "plan" : "plan-rate", title, "detail-input", "number"));
    content.append(label);
  }
  content.append(button("Готово", "primary", () => { popup.close(); render(); }));
  dialog("Панель детализации плана и ставки", content);
}

function currentRow(step) {
  const row = el("li", "step current");
  row.setAttribute("aria-current", "step");
  const heading = el("h2", "", step.title);
  heading.tabIndex = -1;
  row.append(heading);
  const body = el("div", "options-body");
  row.append(body);
  const group = () => stepChoices(step, value => updateChoice(step, value));

  switch (step.key) {
    case "format":
      body.append(formatControls((key, value) => render(false, key, value)));
      break;
    case "plan": {
      const line = el("div", "inline-extra");
      line.append(textField("plan", "План", "plan-input", "number"), button("Детализировать", "text-button", planDetails));
      line.classList.add("plan-controls");
      body.append(line);
      break;
    }
    case "calculation": {
      const method = values.get("calculation");
      if (method) body.append(selectedCalculation(method));
      else body.append(group());
      break;
    }
    case "period-totals":
      row.classList.add("period-totals-step");
      body.append(el("p", "period-caption", periodLabel()), group());
      break;
    default:
      if (step.note) body.append(el("p", "note", step.note));
      body.append(group());
  }

  if (step.key === "period") body.append(el("p", "note warning", "После сохранения KPI изменить настройку нельзя"));
  if (step.key === "payroll" && values.get("payroll") === "Брать по виду НУ") {
    body.append(button(values.get("accrual") || "Добавить НУ", "text-button step-link", () => openPicker("accrual")));
  }
  if (!step.advance) {
    const actions = el("div", "step-actions");
    const next = button(step.key === "payroll" ? "Завершить настройку" : "Далее", "primary", continueFrom);
    next.dataset.action = "next";
    actions.append(next);
    row.append(actions);
  }
  return row;
}

function anchoredMenu(title, content, trigger, width, variant) {
  popup.classList.add("anchored-menu");
  popup.style.left = "0px";
  popup.style.top = "0px";
  popup.style.setProperty("--menu-width", width + "px");
  if (variant) popup.classList.add(variant);
  dialog(title, content);

  popup.tabIndex = -1;
  popup.focus({ preventScroll: true });
  const firstCaption = () => popup.querySelector(".choice-title, .popup-list button");
  const position = () => {
    const text = document.createRange();
    text.selectNodeContents(trigger);
    const anchor = text.getBoundingClientRect();
    text.selectNodeContents(firstCaption());
    const caption = text.getBoundingClientRect();
    const panel = popup.getBoundingClientRect();
    const left = anchor.left - (caption.left - panel.left);
    const top = (anchor.top + anchor.bottom - caption.top - caption.bottom) / 2 + panel.top;
    popup.style.left = Math.max(8, Math.min(left, document.documentElement.clientWidth - panel.width - 22)) + "px";
    popup.style.top = Math.max(8, Math.min(top, document.documentElement.clientHeight - panel.height - 8)) + "px";
  };
  const dismissOutside = (click) => {
    if (click.target !== popup) return;
    const bounds = popup.getBoundingClientRect();
    if (click.clientX < bounds.left || click.clientX > bounds.right ||
        click.clientY < bounds.top || click.clientY > bounds.bottom) popup.close();
  };
  position();
  window.addEventListener("resize", position);
  popup.addEventListener("click", dismissOutside);
  popup.addEventListener("close", () => {
    window.removeEventListener("resize", position);
    popup.removeEventListener("click", dismissOutside);
    popup.classList.remove("anchored-menu");
    if (variant) popup.classList.remove(variant);
    popup.style.removeProperty("--menu-width");
    popup.removeAttribute("tabindex");
    popup.style.removeProperty("left");
    popup.style.removeProperty("top");
  }, { once: true });
}


function refreshAfterEdit() {
  if (values.has("period-totals") && !periodTotals().includes(values.get("period-totals"))) {
    values.delete("period-totals");
    goTo("period-totals");
  } else if ((finished || current === "payroll") && !values.has("department") &&
      availableSteps().some(step => step.key === "department")) {
    goTo("department");
  } else if (current === "department" && !availableSteps().some(step => step.key === current)) {
    goTo("payroll");
  } else {
    render();
  }
}

function chooseFromMenu(step, trigger) {
  const group = stepChoices(step, (value) => {
    values.set(step.key, value);
    if (step.key === "audience" && value !== "Сотрудникам и подразделениям" ||
        step.key === "calculation" && value === "По счетчику") values.delete("department");
    saved = false;
    popup.close();
    refreshAfterEdit();
    wizard.querySelector('[data-step="' + step.key + '"]')?.focus({ preventScroll: true });
    if (step.key === "payroll" && value === "Брать по виду НУ" && !values.has("accrual")) {
      popup.addEventListener("close", () => openPicker("accrual"), { once: true });
    }
  });
  if (step.key === "calculation") group.querySelector(".choice-title").textContent = "Сумма зависимых показателей";
  anchoredMenu(step.title, group, trigger, menuWidths[step.key], { importance: "importance-menu", trend: "trend-menu" }[step.key]);
}

function editFormat(trigger) {
  const draft = new Map(values);
  const body = el("div", "format-menu-body");
  const redraw = (key, value) => {
    body.replaceChildren(formatControls(redraw, draft));
    if (key) {
      [...body.querySelectorAll("input")].find((input) => input.name === key && input.value === value)?.focus();
    }
  };
  redraw();
  anchoredMenu("Формат", body, trigger, menuWidths.format, "format-menu");
  const apply = iconButton("Применить формат", imageIcon("menu-check"), "confirm-icon", () => {
    setFormat(draft.get("format"));
    if (draft.has("scale")) values.set("scale", draft.get("scale"));
    saved = false;
    popup.close();
    refreshAfterEdit();
  });
  popup.querySelector(".popup-close").before(apply);
}

function editCompleted(step, trigger) {
  if (step.key === "format") editFormat(trigger);
  else if (step.key === "plan") goTo(step.key);
  else chooseFromMenu(step, trigger);
}

function importanceWeight() {
  const label = el("label", "importance-weight");
  const input = el("input");
  const initialWeight = "0.5";
  input.type = "text";
  input.inputMode = "decimal";
  input.autocomplete = "off";
  input.setAttribute("aria-label", "Вес ключевого показателя от 0 до 1");
  input.value = values.get("importance-weight") ?? initialWeight;
  input.addEventListener("input", () => {
    const normalized = input.value.trim().replace(",", ".");
    const valid = /^(?:0(?:\.\d*)?|1(?:\.0*)?|\.\d+)$/.test(normalized);
    if (valid) {
      values.set("importance-weight", String(Number(normalized)));
      input.removeAttribute("aria-invalid");
    } else {
      input.setAttribute("aria-invalid", "true");
    }
  });
  input.addEventListener("blur", () => {
    input.value = values.get("importance-weight") ?? initialWeight;
    input.removeAttribute("aria-invalid");
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") input.blur();
  });
  label.append(el("span", "", ", с весом"), input);
  return label;
}

function completedRow(step, department, combineDepartment) {
  const row = el("li", "passed");
  row.append(el("span", "step-label", step.title));
  const value = values.get(step.key) || (step.key === "plan" ? "Не указан" : "Не выбрано");
  if (step.key === "calculation" && values.has(step.key)) {
    row.append(selectedCalculation(value, true));
    return row;
  }
  const text = step.key === "period-totals" ? value.toLowerCase() : value;
  const line = el("div", "result-line");
  const valueControl = button(text, "text-button result-value", (event) => editCompleted(step, event.currentTarget));
  valueControl.dataset.step = step.key;
  valueControl.disabled = periodLocked && step.key === "period";
  if (step.key === "period-totals") {
    const total = el("div", "summary-value");
    total.append(el("span", "summary-prefix", periodLabel()), valueControl);
    line.append(total);
  } else {
    line.append(valueControl);
  }
  if (step.key === "payroll" && value === "Брать по виду НУ") {
    line.append(button(values.get("accrual") || "Добавить НУ", "text-button summary-link", () => openPicker("accrual")));
  }
  if (step.key === "importance" && value === "Ключевой") {
    line.classList.add("importance-summary");
    line.append(importanceWeight());
  }
  if (step.key === "importance") {
    line.append(iconButton("История весов", actionIcon("more-vertical"), "text-button inline-icon", event => weightHistory(event.currentTarget)));
  }
  if (step.key === "format" && values.has("trend")) {
    const trendStep = steps.find(({ key }) => key === "trend");
    const glyph = values.get("trend") === "Больше" ? "trend-up" : "trend-down";
    const trend = iconButton("Изменить тренд", actionIcon(glyph), "text-button inline-icon", (event) => chooseFromMenu(trendStep, event.currentTarget));
    line.append(trend);
  }
  if (step.key === "plan") {
    const detail = iconButton("Детализировать план", actionIcon("more-vertical"), "text-button inline-icon", planDetails);
    const panel = iconButton("Панель детализации плана", actionIcon("open-panel"), "text-button inline-icon", event => serviceWindow("Панель детализации плана и ставки", event.currentTarget));
    line.append(detail, panel);
    if (values.get("plan") && values.get("department") === "method" && values.get("calculation") === "По формуле") {
      const note=el("div","department-plan-note","План подразделения - ");
      const rule=button(values.get("department-plan")||"по сотрудникам","text-button",()=>{
        const menu=overlay("План подразделения","scheme-menu",rule);
        for(const name of ["Сумма","Среднее","Минимальное","Максимальное","Равен плану одного сотрудника"]){
          const option=button(name,"text-button",()=>{values.set("department-plan",name.toLowerCase());saved=false;menu.panel.close();render();});
          if(name.startsWith("Равен"))option.append(el("small","","Когда план не зависит от кол-ва сотрудников, например, процент выполнения."));
          menu.body.append(option);
        }
      });
      note.append(rule);line.append(note);
    }
  }
  if (step.key === "period-totals" && combineDepartment && department) {
    const departmentStep = steps.find(({ key }) => key === "department");
    const total = el("div", "summary-value department-summary");
    const selected = departmentOptions().find(item => item.key === department);
    const value = button((selected.summary || selected.label).toLowerCase(), "text-button result-value", (event) => chooseFromMenu(departmentStep, event.currentTarget));
    value.dataset.step = "department";
    total.append(el("span", "summary-prefix", "По подразделению"), value);
    line.append(total);
  }
  row.append(line);
  return row;
}

function usedInRow() {
  const list = el("li", "result-actions");
  list.append("Используется в");
  for (const label of ["Схемы 3", "KPI 3", "Рейтинги 1"]) {
    const chip = button(label, "chip", () => {
      const active = chip.getAttribute("aria-pressed") === "true";
      for (const item of list.querySelectorAll(".chip")) item.setAttribute("aria-pressed", "false");
      chip.setAttribute("aria-pressed", String(!active));
    });
    chip.setAttribute("aria-pressed", "false");
    list.append(chip);
  }
  if (saved) {
    const status = el("span", "saved-status", "Настройки сохранены");
    status.setAttribute("role", "status");
    list.append(status);
  }
  return list;
}

function render(moveFocus = false, focusKey, focusValue) {
  const available = availableSteps();
  const index = available.findIndex(({ key }) => key === current);
  const group = el("li", "step-box");
  const visible = el("ol");
  group.tabIndex = -1;
  group.append(visible);
  const pending = [];
  const combineDepartment = finished || current === "payroll";
  for (const [position, step] of available.entries()) {
    if (position === index) {
      visible.append(currentRow(step));
    } else if (finished || position < index) {
      if (step.key === "trend" || (step.key === "department" && combineDepartment)) continue;
      visible.append(completedRow(step, values.get("department"), combineDepartment));
    } else if (step.key !== "trend") {
      pending.push(el("li", "step pending", step.pending ?? step.title));
    }
  }
  wizard.replaceChildren(group, ...pending);
  if (finished) wizard.append(usedInRow());
  save.disabled = !finished || saved;
  fields.forEach((field) => { field.readOnly = saved; });

  if (focusKey) {
    const selected = [...wizard.querySelectorAll("input[type=radio]")].find((input) => input.name === focusKey && input.value === focusValue);
    (selected ?? wizard.querySelector(".current .calc-method"))?.focus({ preventScroll: true });
  } else if (moveFocus) {
    const target = wizard.querySelector(finished ? ".step-box" : ".current h2");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }
}

save.addEventListener("click", () => { saved = true; periodLocked = true; render(); });
card.querySelector(".date").addEventListener("click", event => periodPicker(event.currentTarget));
card.querySelector(".close-card").addEventListener("click", () => {
  card.hidden = true;
  document.querySelector(".background-add").focus();
});
document.querySelector(".background-add").addEventListener("click", () => {
  card.hidden = false;
  card.querySelector(".title-field").focus();
});
render();
