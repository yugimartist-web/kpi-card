// Independent native dialogs keep a parent picker and its unconfirmed choices alive.
function placeOverlay(panel, anchor) {
  const rect = anchor.getBoundingClientRect();
  const frame = document.querySelector(".desktop").getBoundingClientRect();
  const right = Math.min(innerWidth, frame.right), bottom = Math.min(innerHeight, frame.bottom);
  const size = panel.getBoundingClientRect();
  panel.style.left = Math.max(4, Math.min(rect.left, right - size.width - 4)) + "px";
  panel.style.top = Math.max(4, rect.bottom + size.height + 4 <= bottom ? rect.bottom + 4 : rect.top - size.height - 4) + "px";
}

function overlay(title, style, anchor) {
  const panel = el("dialog", "component-popup overlay " + style);
  panel.setAttribute("aria-label", title);
  const header = el("div", "popup-title");
  const close = iconButton("Закрыть", imageIcon("panel-close-link"), "text-button popup-close", () => panel.close());
  header.append(el("strong", "", title), close);
  const body = el("div", "overlay-body");
  panel.append(header, body);
  card.append(panel);
  panel.showModal();
  const position = () => { if (anchor?.isConnected) placeOverlay(panel, anchor); };
  const observer = new ResizeObserver(position);
  if (anchor) { observer.observe(panel); window.addEventListener("resize", position); }
  panel.addEventListener("close", () => {
    observer.disconnect(); window.removeEventListener("resize", position); panel.remove();
    if (anchor?.isConnected) anchor.focus({preventScroll:true});
  }, {once:true});
  panel.addEventListener("click", e => {
    if (e.target !== panel) return;
    const b = panel.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) panel.close();
  });
  return {panel, header, body};
}

function serviceWindow(title, anchor) {
  return overlay(title, "service-window", anchor);
}

function iconDirectory(trigger) {
  const {panel, body} = overlay("Выберите иконку показателя", "icon-library", trigger);
  for (let index = 0; index < 30; index++) {
    const img = new Image();
    img.src = "assets/kpi-icons/" + index + ".svg"; img.alt = "";
    const item = iconButton("Иконка " + (index + 1), img, "icon-tile", () => {
      trigger.replaceChildren(img.cloneNode()); panel.close();
    });
    body.append(item);
  }
}

function periodPicker(trigger) {
  const {panel,header,body} = overlay("Быстрый выбор периода","period-picker",trigger);
  const months = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
  let year=Number(trigger.dataset.year)||2026;
  const caption=header.querySelector("strong");
  for (const [offset,sign] of [[-1,"‹"],[1,"›"]]) {
    const arrow=button(sign,"text-button year-arrow",()=>{year+=offset;draw();});
    arrow.setAttribute("aria-label",offset<0?"Предыдущий год":"Следующий год");
    header.lastElementChild.before(arrow);
  }
  const draw=()=>{
    caption.textContent=String(year);body.replaceChildren();
    for (const [y,count] of [[year,12],[year+1,2]]) {
      if(y!==year)body.append(el("strong","",String(y)));
      months.slice(0,count).forEach((month,i) => body.append(button(month,"text-button",()=>{
        const date=new Date(y,i,1);
        trigger.textContent="с "+new Intl.DateTimeFormat("ru",{day:"numeric",month:"long"}).format(date).replace(/^1 /,"")+" по …";
        trigger.dataset.year=y;trigger.title=month+" "+y;panel.close();
      })));
    }
  };
  draw();
}

function weightHistory(trigger) {
  const {panel,header,body} = overlay("История весов","weight-history",trigger);
  const add = button("+","calc-add",e=>serviceWindow("Быстрый выбор периода",e.currentTarget));
  add.setAttribute("aria-label","Добавить период");header.children[0].after(add);
  const labels = ["Ключевой","Обычный","Вспомогательный"];
  const periods = ["Февраль’27 - ...","Январь","Ноябрь’26 - Декабрь’26"];
  for(const [i,period] of periods.entries()) {
    const row = el("div","history-row");
    const key = "history-kind-"+i;
    const currentKind = () => values.get(key) || labels[2-i];
    const glyph = (label) => imageIcon(["key-indicator","regular-indicator","auxiliary-indicator"][labels.indexOf(label)]);
    const kind = button("","text-button history-kind",()=>{
      const menu=overlay("Значимость показателя","history-menu",kind);
      for(const [j,label] of labels.entries()){
        const opt=button(label+" показатель","text-button history-option",()=>{
          values.set(key,label); kind.replaceChildren(glyph(label));kind.setAttribute("aria-label",label+" показатель");
          weight.hidden=j!==0;menu.panel.close();
        });
        opt.prepend(glyph(label));
        if(!j)opt.append(el("small","","Можно сделать только показатель с плановым значением"));
        opt.setAttribute("aria-pressed",String(currentKind()===label)); menu.body.append(opt);
      }
    });
    kind.append(glyph(currentKind()));
    kind.setAttribute("aria-label",currentKind()+" показатель");
    const weight=el("input","history-weight");weight.type="number";weight.min="0";weight.max="1";weight.step="0.01";weight.value=values.get("history-weight-"+i)??values.get("importance-weight")??"0.5";weight.hidden=currentKind()!==labels[0];
    weight.setAttribute("aria-label","Вес за "+period);weight.onchange=()=>{if(weight.value&&weight.validity.valid)values.set("history-weight-"+i,weight.value);else weight.value=values.get("history-weight-"+i)??"0.5";};
    row.append(el("span","",period),kind,weight);body.append(row);
  }
}

function infoTip(trigger,title,description="",action=null,warning=false,enabled=()=>true) {
  let box,timer;
  const hide=()=>{clearTimeout(timer);if(box){box.remove();box=null;trigger.removeAttribute("aria-describedby");}};
  const later=()=>{clearTimeout(timer);timer=setTimeout(hide,180);};
  const show=()=>{
    clearTimeout(timer);if(box||!trigger.isConnected||!enabled())return;
    box=el("div","figma-tip"+(warning?" warning-tip":""));box.id="tip-"+Math.random().toString(36).slice(2);
    box.setAttribute("role","tooltip");trigger.setAttribute("aria-describedby",box.id);
    box.append(el("span","tip-title",title));
    if(description)box.append(el("span","tip-description",description));
    if(action)box.append(button(action.label,"text-button tip-action",()=>{action.run();hide();}));
    box.append(iconButton("Закрыть",imageIcon("panel-close-link"),"text-button tip-close",hide));
    box.onpointerenter=()=>clearTimeout(timer);box.onpointerleave=later;box.onfocusout=later;box.onfocusin=()=>clearTimeout(timer);
    (trigger.closest("dialog") || card).append(box);placeOverlay(box,trigger);
  };
  trigger.addEventListener("pointerenter",show);trigger.addEventListener("focus",show);
  trigger.addEventListener("pointerleave",later);trigger.addEventListener("blur",later);
  trigger.addEventListener("keydown",e=>{if(e.key==="Escape")hide();});
  return {show,hide};
}

function directoryFrame(type) {
  const frame=document.querySelector(".desktop");
  const align=()=>{
    const r=frame.getBoundingClientRect();
    popup.style.setProperty("--directory-right",Math.max(0,innerWidth-r.right)+"px");
    popup.style.setProperty("--directory-top",Math.max(0,r.top)+"px");
    popup.style.setProperty("--directory-height",Math.min(innerHeight,r.height)+"px");
  };
  align();window.addEventListener("resize",align);popup.classList.add("directory-frame",type);
  const rail=card.querySelector(".rail-group.bottom").cloneNode(true);
  rail.className="directory-rail";rail.setAttribute("aria-hidden","true");popup.append(rail);
  function cleanup(){window.removeEventListener("resize",align);popup.classList.remove("directory-frame",type);rail.remove();popup.removeEventListener("close",cleanup);}
  popup.addEventListener("close",cleanup,{once:true});return cleanup;
}

const iconTrigger=card.querySelector(".choose-kpi-icon");
iconTrigger.onclick=()=>iconDirectory(iconTrigger);
const bellTrigger=card.querySelector(".notification-button");
bellTrigger.onclick=()=>serviceWindow("Провал в раздел уведомлений",bellTrigger);
const fixTrigger=card.querySelector(".fixation-button");
function setFixation(enabled) {
  values.set("fixed",enabled);
  fixTrigger.setAttribute("aria-pressed",String(enabled));
  fixationTip.hide();
}
const fixationTip=infoTip(fixTrigger,"Значение показателя не фиксируется","",{
  label:"Включите фиксацию, чтобы в закрытых периодах зафиксировать показатель от изменений",
  run:()=>setFixation(true)
},false,()=>!values.get("fixed"));
fixTrigger.onclick=()=>{
  if(!values.get("fixed")){setFixation(true);return;}
  const {panel,body}=overlay("Отключить фиксацию показателя?","fix-confirm");
  body.append(el("p","","Показатель будет пересчитываться в закрытых периодах! Это может повлиять на данные для расчета зарплаты и результативность. Продолжить?"));
  body.append(button("Да","",()=>{setFixation(false);panel.close();}),button("Отмена","",()=>panel.close()));
};
infoTip(card.querySelector(".fields label input"),"Используется в заголовках таблиц");
const aliasInput=card.querySelectorAll(".fields label input")[1];
const aliasTip=infoTip(aliasInput,"Это имя уже используется в другом показателе","Доступное имя",{label:"ОбщСум1",run:()=>{aliasInput.value="ОбщСум1";}},true,()=>aliasInput.value.trim()==="ОбщСум");
// The prototype demonstrates the conflict on the alias ОбщСум.
aliasInput.addEventListener("input",()=>{if(aliasInput.value.trim()==="ОбщСум")aliasTip.show();else aliasTip.hide();});
