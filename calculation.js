const metricSources = [
  { name: "Продажа лицензий", code: "ПродажаЛиц", description: "Процент бонуса от каждого проданного лицензионного наименования на 2 года" },
  { name: "Услуги", code: "БонУслуги", description: "Бонус за продажу услуг" },
  { name: "Оборудование и чужие программы", code: "БонТовары", description: "Бонус за продажу товаров. В том числе за продажу права использования КриптоПро и проч..." },
  { name: "Оформление документов", code: "ОформДок", description: "Фиксированная сумма бонуса за оформление документов отгрузки" },
  { name: "Сертификаты ЭП", code: "БонЭП", description: "Бонус за продажу сертификатов электронных подписей" },
  { name: "Продажа ОФД", code: "БонОФД", description: "Бонус за продажу ОФД" },
];
const metricDetails = new Map();
const expandedMetrics = new Set();
const counterFields = [
  { key: "name", label: "Данные", options: ["Сальдо", "Обороты", "ОператорыПоддержки.Количество", "Чаты", "Звонки", "СотрудниковВОтпуске", "СотрудниковНаБольничном", "СотрудниковВОтгуле", "СотрудниковВКомандировке", "СотрудниковВДекрете", "ЧатовНовых", "ЧатовВРаботе", "ЧатовОтвеченных", "МаксВремяОжиданияОтветаВЧате", "КоличествоПоАктивности", "СотрудниковСИстекающимиНЭП"] },
  { key: "account", label: "Счет учета", options: ["90-01 Выручка"], required: true },
  { key: "income", label: "Вид дохода", options: ["Реализация услуг"] },
  { key: "object", label: "Объект учета", options: ["ООО «Заря»"] },
  { key: "direction", label: "Направление деятельности", options: ["Финансирование"] },
  { key: "vat", label: "Ставка НДС", options: ["НДС 20%"] },
  { key: "company", label: "Укажите компанию", options: ["Все юрлица"] },
];
const counterDefaults = { name: "Сальдо", account: "90-01 Выручка", accounting: "Бухгалтерский учет" };

function updateCalculationView() {
  saved = false;
  render();
}

function metricSummary(method) {
  return values.get("metrics:" + method) ?? [];
}

function openMetricPicker(method) {
  const draft = new Set(metricSummary(method));
  const content = el("div", "metric-picker-content");
  const searchBar = el("div", "metric-search-bar");
  const search = el("input", "picker-search");
  search.type = "search";
  search.placeholder = "Показатель";
  search.setAttribute("aria-label", "Найти показатель");
  let scheme = "Эффективность работника";
  const tag = button("", "metric-scheme", () => setScheme("Все схемы"));
  const filter = iconButton("Фильтр по схемам", imageIcon("scheme-filter"), "text-button scheme-filter", () => {
    const child = overlay("ФИЛЬТР", "scheme-menu", filter);
    for (const name of ["Все схемы", "Эффективность работника", "Схема мотивации отдела продаж", "Схема менеджеров", "Схема руководителей"]) {
      const opt = button(name, "text-button", () => { setScheme(name); child.panel.close(); });
      opt.setAttribute("aria-pressed", String(scheme === name)); child.body.append(opt);
    }
  });
  function setScheme(name) {
    scheme = name; tag.textContent = name + " ×"; tag.hidden = name === "Все схемы";
    redraw(); setCount();
  }
  tag.textContent = scheme + " ×";
  searchBar.append(search, tag, filter);
  const list = el("div", "metric-picker-list");
  const count = el("span", "metric-picker-count");
  const apply = iconButton("Подтвердить выбор", imageIcon("menu-check"), "confirm-icon", () => {
    values.set("metrics:" + method, [...draft]);
    popup.close();
    updateCalculationView();
  });
  const setCount = () => {
    const shown = [...list.querySelectorAll("input")];
    const checked = shown.filter((input) => input.checked).length;
    selectAll.disabled = shown.length === 0;
    selectAll.checked = shown.length > 0 && checked === shown.length;
    selectAll.indeterminate = checked > 0 && checked < shown.length;
    count.textContent = draft.size ? "Отмечено " + draft.size : "";
    apply.hidden = draft.size === 0 && metricSummary(method).length === 0;
  };
  const redraw = () => {
    const query = search.value.trim().toLocaleLowerCase("ru");
    list.replaceChildren();
    const metrics = ["Все схемы", "Эффективность работника"].includes(scheme) ? metricSources : [];
    for (const metric of metrics.filter(({ name, code }) => (name + " " + code).toLocaleLowerCase("ru").includes(query))) {
      const row = el("label", "metric-picker-row");
      const check = el("input");
      check.type = "checkbox";
      check.checked = draft.has(metric.code);
      check.addEventListener("change", () => {
        if (check.checked) draft.add(metric.code);
        else draft.delete(metric.code);
        setCount();
      });
      const main = el("span", "metric-picker-text");
      const title = el("span", "", metric.name);
      title.append(el("small", "", " / " + metric.code));
      main.append(title, el("small", "metric-description", metric.description));
      row.append(check, main, el("span", "metric-plan", "1 000"));
      list.append(row);
    }
  };
  search.addEventListener("input", () => {
    redraw();
    setCount();
  });
  const selectAll = el("input");
  selectAll.type = "checkbox";
  selectAll.setAttribute("aria-label", "Отметить видимые показатели");
  selectAll.addEventListener("change", () => {
    const checked = selectAll.checked;
    for (const check of list.querySelectorAll("input")) {
      check.checked = checked;
      check.dispatchEvent(new Event("change"));
    }
  });
  searchBar.prepend(selectAll);
  content.append(el("span", "metric-plan-title", "План"), list);
  redraw();
  setCount();
  popup.classList.add("picker-popup", "metric-picker");
  dialog("Выбор показателя", content);
  directoryFrame("metrics-directory");
  popup.querySelector(".popup-title").prepend(searchBar);
  popup.querySelector(".popup-close").before(count, apply);
  popup.addEventListener("close", () => popup.classList.remove("picker-popup", "metric-picker"), { once: true });
  search.focus({ preventScroll: true });
}

function openMetricDetails(method, metric) {
  const id = method + ":" + metric.code;
  const draft = { ...metricDetails.get(id) };
  const options = [
    ["period", "Период, мес."], ["offset", "Сдвиг, мес."], ["factor", "Коэффициент"],
  ];
  const body = el("form", "metric-settings");
  for (const [key, title] of options) {
    const label = el("label", "field-with-label");
    const input = el("input", "detail-input");
    input.type = "number";
    input.step = key === "factor" ? "any" : "1";
    if (key === "period") input.min = "0";
    input.value = draft[key] ?? "";
    input.placeholder = key === "factor" ? "1" : "0";
    input.addEventListener("input", () => { draft[key] = input.value; });
    label.append(el("span", "", title), input);
    body.append(label);
  }
  const apply = el("button", "primary", "Готово");
  apply.type = "submit";
  body.append(apply);
  body.addEventListener("submit", (event) => {
    event.preventDefault();
    metricDetails.set(id, draft);
    popup.close();
    updateCalculationView();
  });
  dialog(metric.name, body);
}

function dependencyList(method) {
  const codes = metricSummary(method);
  const expanded = expandedMetrics.has(method);
  const list = el("div", "dependency-list");
  const metricCodes = expanded ? codes : codes.slice(0, 3);
  for (const code of metricCodes) {
    const metric = metricSources.find((entry) => entry.code === code);
    const row = el("div", "dependency-row");
    const caption = button("", "text-button dependency-caption", () => openMetricDetails(method, metric));
    caption.append(el("span", "", metric.name), el("small", "", " / " + code));
    const details = metricDetails.get(method + ":" + code);
    const detail = el("span", "dependency-detail");
    if (details?.period) detail.append("За период " + details.period + " мес.");
    if (details?.offset) detail.append((detail.textContent ? ", " : "") + "сдвиг " + details.offset + " мес.");
    const factor = el("span", "dependency-factor", details?.factor ? "× " + details.factor : "");
    const remove = iconButton("Удалить «" + metric.name + "»", imageIcon("panel-close-link"), "text-button dependency-remove", () => {
      values.set("metrics:" + method, codes.filter((item) => item !== code));
      updateCalculationView();
    });
    row.append(caption, detail, factor, remove);
    list.append(row);
  }
  if (codes.length > 3) {
    const label = expanded ? "Свернуть показатели" : "Показать все показатели";
    const toggle = iconButton(label, actionIcon(expanded ? "chevron-up" : "chevron-down"), "calc-collapse", () => {
      if (expanded) expandedMetrics.delete(method);
      else expandedMetrics.add(method);
      render();
    });
    toggle.setAttribute("aria-expanded", String(expanded));
    list.append(toggle);
  }
  return list;
}

function addMetrics(method) {
  return iconButton("Добавить показатели", actionIcon("add-glyph"), "calc-add", () => openMetricPicker(method));
}

function formulaEditor() {
  const box = el("div", "calc-formula");
  const edit = el("textarea");
  edit.placeholder = "//Введите код";
  edit.setAttribute("aria-label", "Код формулы");
  edit.value = values.get("formula-code") ?? "";
  edit.addEventListener("input", () => {
    values.set("formula-code", edit.value);
    saved = false;
    save.disabled = !finished;
  });
  const expand = iconButton("Развернуть редактор", actionIcon("expand-glyph"), "text-button formula-expand",
    event => {
      const { panel, body } = overlay("Редактор прикладного кода", "code-window", event.currentTarget);
      const draft = edit.cloneNode();
      draft.value = edit.value;
      body.append(draft, button("Готово", "primary", () => {
        edit.value = draft.value;
        edit.dispatchEvent(new Event("input"));
        panel.close();
      }));
      draft.focus();
    });
  box.append(edit, expand);
  return box;
}

function counterSummary(settings) {
  const fragment = document.createDocumentFragment();
  if (settings.name) fragment.append(settings.name);
  if (settings.account) {
    const split = settings.account.indexOf(" ");
    if (settings.name) fragment.append(", ");
    fragment.append(el("strong", "", split >= 0 ? settings.account.slice(0, split) : settings.account));
    if (split >= 0) fragment.append(settings.account.slice(split));
  }
  return fragment;
}

function counterControls(draft, openDirectory, refresh, commit) {
  const body = el("div", "counter-fields");
  for (const field of counterFields) {
    const row = el("div", "counter-field");
    const value = draft[field.key];
    const pick = button(value || field.label, "text-button counter-pick", () => openDirectory(field));
    if (field.key === "account" && value) pick.replaceChildren(counterSummary({ account: value }));
    pick.classList.toggle("empty", !value);
    const directory = iconButton(field.label, imageIcon("counter-directory"), "text-button counter-directory", () => openDirectory(field));
    row.append(pick);
    if (value && !field.required) row.append(iconButton("Очистить " + field.label.toLocaleLowerCase("ru"), imageIcon("panel-close-link"), "text-button counter-clear", () => {
      draft[field.key] = "";
      commit();
      refresh();
    }));
    row.append(directory);
    if (field.required) row.append(el("span", "counter-required", "*"));
    body.append(row);
  }

  const modes = el("div", "counter-segments");
  for (const mode of ["Бухгалтерский учет", "Налоговый учет"]) {
    const select = button(mode, "text-button", () => {
      draft.accounting = mode;
      commit();
      refresh();
    });
    select.setAttribute("aria-pressed", String(draft.accounting === mode));
    modes.append(select);
  }
  body.append(modes);
  return body;
}

function counterDirectory(field, select, back) {
  const body = el("div", "counter-directory-body");
  const search = el("input", "picker-search");
  search.type = "search";
  search.placeholder = field.label;
  search.setAttribute("aria-label", "Поиск: " + field.label);
  const list = el("div", "counter-directory-list");
  const redraw = () => {
    const term = search.value.trim().toLocaleLowerCase("ru");
    list.replaceChildren();
    function addItem(parent, name) {
      const row = button("", "picker-row", () => select(name));
      row.append(el("span", "", name));
      if (field.key === "name") row.append(el("small", "", "Функция"));
      parent.append(row);
    }
    if (field.key !== "name") {
      for (const option of field.options.filter(value => value.toLowerCase().includes(term))) addItem(list,option);
      return;
    }
    function group(parent, name, code, open) {
      const section=el("details","counter-group");section.open=open;
      const heading=el("summary");
      heading.append(el("span","",name),el("small","",code));section.append(heading);parent.append(section);
      return section;
    }
    if (!term) group(list,"Фильтр","Фильтр",false);
    const account=group(list,"Аккаунт","Аккаунт",true);
    const options=[...field.options.slice(2), ...field.options.slice(0,2)];
    for (const name of options.filter(value=>value.toLowerCase().includes(term))) {
      if (name==="Чаты" || name==="Звонки") {
        const branch=group(account,name,name,false);
        for(const child of options.filter(value=>value!==name && value.startsWith(name==="Чаты"?"Чат":"Звон"))) addItem(branch,child);
      } else addItem(account,name);
    }
    if(!term)group(list,"Пользователь","Сотрудник",false);
  };
  search.addEventListener("input", redraw);
  redraw();
  body.append(search, list);
  if (back) body.append(button("Назад", "text-button counter-back", () => back()));
  dialog(field.key === "name" ? "Справочник счетчиков" : field.label, body);
  const cleanup = directoryFrame("counter-sheet");
  const bar = popup.querySelector(".popup-title");
  bar.prepend(search);
  if (back) {
    const cancelChild = event => {
      event.preventDefault(); cleanup(); popup.classList.remove("counter-directory-popup"); back();
    };
    const close = bar.querySelector(".popup-close");
    close.onclick = null;
    close.addEventListener("click", e => { e.stopImmediatePropagation(); cancelChild(e); }, {capture:true});
    popup.addEventListener("cancel", cancelChild);
    const dispose = () => { cleanup(); popup.removeEventListener("cancel",cancelChild); };
    const selectValue=select, returnBack=back;
    select=value=>{dispose();selectValue(value);};
    back=()=>{dispose();returnBack();};
  }
  popup.classList.add("counter-directory-popup");
  popup.addEventListener("close", () => popup.classList.remove("counter-directory-popup"), { once: true });
  search.focus({ preventScroll: true });
}

function openCounterEditor() {
  const draft = { ...(values.get("counter-settings") ?? counterDefaults) };
  const editor = () => {
    popup.classList.remove("counter-directory-popup");
    const content = counterControls(draft, (field) => counterDirectory(field, (value) => {
      draft[field.key] = value;
      editor();
    }, editor), editor, () => {});
    dialog("Счетчик", content);
    const apply = iconButton("Применить счетчик", imageIcon("menu-check"), "confirm-icon", () => {
      values.set("counter-settings", draft);
      popup.close();
      updateCalculationView();
    });
    apply.disabled = !draft.name || !draft.account;
    popup.querySelector(".popup-close").before(apply);
  };
  popup.classList.add("counter-popup");
  editor();
  popup.addEventListener("close", () => popup.classList.remove("counter-popup"), { once: true });
}

function inlineCounter() {
  const draft = { ...(values.get("counter-settings") ?? counterDefaults) };
  const commit = () => { values.set("counter-settings", draft); saved = false; };
  return counterControls(draft, (field) => counterDirectory(field, (value) => {
    draft[field.key] = value;
    commit();
    popup.close();
    render();
  }), render, commit);
}

function selectedCalculation(method, completed = false) {
  const body = el("div", completed ? "calc-details calc-completed" : "calc-details");
  const headline = el("div", "calc-heading");
  const methodControl = button(method, "text-button result-value calc-method", (event) => {
    chooseFromMenu(steps.find(({ key }) => key === "calculation"), event.currentTarget);
  });
  methodControl.dataset.step = "calculation";
  headline.append(methodControl);
  body.append(headline);
  if (method === "Сумма показателей") {
    headline.append(addMetrics(method));
    body.append(dependencyList(method));
  } else if (method === "По формуле") {
    const dependencies = el("div", "calc-heading calc-dependencies");
    dependencies.append(el("span", "", "Зависит от"), addMetrics(method));
    if (completed) headline.append(actionIcon("formula-sort-glyph"));
    body.append(formulaEditor(), dependencies, dependencyList(method));
  } else if (method === "По счетчику") {
    if (completed) {
      const counter = button("", "text-button counter-summary", openCounterEditor);
      counter.append(counterSummary(values.get("counter-settings") ?? counterDefaults));
      headline.append(counter);
    } else {
      body.append(inlineCounter());
    }
  }
  return body;
}
