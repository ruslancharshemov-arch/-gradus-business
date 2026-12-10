let data=[
["ХК-001","Шкаф холодильный профессиональный","Холодильное","от 89 000 ₽","❄️"],
["МК-002","Шкаф морозильный","Морозильное","от 105 000 ₽","🧊"],
["ПЛ-003","Плита электрическая промышленная","Тепловое","от 74 000 ₽","♨️"],
["ЖШ-004","Жарочный шкаф","Тепловое","от 58 000 ₽","🔥"],
["ПЕ-005","Печь конвекционная","Пекарское","от 112 000 ₽","🥐"],
["СТ-006","Стол производственный из нержавеющей стали","Нейтральное","от 16 000 ₽","▤"],
["ВХ-007","Витрина холодильная","Холодильное","от 67 000 ₽","🧁"],
["ЛД-008","Ларь морозильный","Морозильное","от 32 000 ₽","🧊"],
["ФР-009","Фритюрница профессиональная","Тепловое","от 21 000 ₽","🍟"]
];
let cat="Все",q="";
const $=s=>document.querySelector(s);
const CART_KEY="gradus-business-cart-v1";
let cart=(()=>{try{return JSON.parse(localStorage.getItem(CART_KEY))||{}}catch{return {}}})();
function saveCart(){localStorage.setItem(CART_KEY,JSON.stringify(cart));updateCount()}
function updateCount(){$("#count").textContent=Object.values(cart).reduce((a,n)=>a+n,0)}
function escapeCatalog(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function draw(){
 const list=data.filter(p=>(cat==="Все"||p[2]===cat)&&p.join(" ").toLowerCase().includes(q.toLowerCase()));
 $("#results").textContent="Найдено: "+list.length+" · товары каталога";
 $("#products").innerHTML=list.map(p=>'<article class="product"><div class="pic">'+(p[6]?'<img src="'+escapeCatalog(p[6])+'" alt="'+escapeCatalog(p[1])+'" loading="lazy">':p[4])+'</div><small>'+escapeCatalog(p[0])+' · '+escapeCatalog(p[2])+'</small><h3>'+escapeCatalog(p[1])+'</h3>'+(p[5]?'<p class="product-description">'+escapeCatalog(p[5])+'</p>':'')+'<strong>'+escapeCatalog(p[3])+'</strong><button data-sku="'+escapeCatalog(p[0])+'">Добавить в заявку</button><button type="button" class="feedback-product-button" data-feedback-open="Товар: '+escapeCatalog(p[1])+' ('+escapeCatalog(p[0])+')">Замечание по товару</button></article>').join("")||"Ничего не найдено";
 document.querySelectorAll("[data-sku]").forEach(b=>b.onclick=()=>{cart[b.dataset.sku]=(cart[b.dataset.sku]||0)+1;saveCart();b.textContent="Добавлено ✓";setTimeout(()=>b.textContent="Добавить в заявку",1000)});
}
async function loadLiveCatalog(){
 if(!window.supabase||!window.GRADUS_SUPABASE_URL||!window.GRADUS_SUPABASE_KEY||window.GRADUS_SUPABASE_URL.includes("ВСТАВЬТЕ")||window.GRADUS_SUPABASE_KEY.includes("ВСТАВЬТЕ")){draw();return;}
 try{
  const db=window.supabase.createClient(window.GRADUS_SUPABASE_URL,window.GRADUS_SUPABASE_KEY);
  const [cr,pr]=await Promise.all([db.from("categories").select("id,name,sort_order").order("sort_order"),db.from("products").select("id,sku,name,description,price,price_label,image_url,category_id,is_active,sort_order").eq("is_active",true).order("sort_order").order("name")]);
  if(cr.error||pr.error)throw (cr.error||pr.error);
  const cats=cr.data||[];
  data=(pr.data||[]).map(p=>{const c=cats.find(x=>x.id===p.category_id);const price=p.price_label||(p.price!=null?new Intl.NumberFormat("ru-RU").format(p.price)+" ₽":"Цена по запросу");return [p.sku||p.id,p.name,c?.name||"Без категории",price,"❄️",p.description||"",p.image_url||""];});
  const aside=document.querySelector("#catalog aside");
  aside.querySelectorAll(".filter").forEach(b=>b.remove());
  const buttons=[{name:"Все товары",value:"Все"},...cats.map(c=>({name:c.name,value:c.name}))];
  buttons.forEach((c,i)=>{const b=document.createElement("button");b.className="filter"+(i===0?" active":"");b.dataset.cat=c.value;b.textContent=c.name;b.addEventListener("click",()=>{cat=b.dataset.cat;aside.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));draw();});aside.append(b);});
  draw();
 }catch(err){console.error("Catalog loading error",err);$("#results").textContent="Не удалось загрузить каталог. Проверьте подключение базы данных.";draw();}
}
function renderCart(){
 const entries=Object.entries(cart).filter(([,n])=>n>0);
 $("#items").innerHTML=entries.length?entries.map(([sku,n])=>{const p=data.find(x=>x[0]===sku);return p?'<div class="cartLine"><div><b>'+p[1]+'</b><small>'+p[0]+' · '+p[3]+'</small></div><div class="qty"><button type="button" data-minus="'+sku+'" aria-label="Уменьшить">−</button><b>'+n+'</b><button type="button" data-plus="'+sku+'" aria-label="Увеличить">+</button><button type="button" class="remove" data-remove="'+sku+'">×</button></div></div>':""}).join(""):"<p>Список пока пуст. Добавьте товары из каталога.</p>";
 $("#cartTotal").textContent=entries.reduce((s,[,n])=>s+n,0)+" поз.";
 document.querySelectorAll("[data-minus]").forEach(b=>b.onclick=()=>changeQty(b.dataset.minus,-1));
 document.querySelectorAll("[data-plus]").forEach(b=>b.onclick=()=>changeQty(b.dataset.plus,1));
 document.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{delete cart[b.dataset.remove];saveCart();renderCart()});
}
function changeQty(sku,delta){cart[sku]=(cart[sku]||0)+delta;if(cart[sku]<=0)delete cart[sku];saveCart();renderCart()}
function requestText(){
 const lines=Object.entries(cart).filter(([,n])=>n>0).map(([sku,n])=>{const p=data.find(x=>x[0]===sku);return p?p[0]+" — "+p[1]+" — количество: "+n:""}).filter(Boolean);
 return "ЗАЯВКА — ГРАДУС БИЗНЕСА\nИмя: "+$("#orderName").value+"\nТелефон: "+$("#orderPhone").value+"\nКомментарий: "+$("#orderComment").value+"\n\nОборудование:\n"+(lines.join("\n")||"Товары не выбраны");
}
document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{cat=b.dataset.cat;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));draw()});
$("#search").onsubmit=e=>{e.preventDefault();q=$("#q").value.trim();draw()};
$("#q").addEventListener("input",()=>{q=$("#q").value.trim();draw()});
$("#openCart").onclick=()=>{renderCart();$("#modal").classList.add("show")};
$("#close").onclick=()=>$("#modal").classList.remove("show");
$("#modal").onclick=e=>{if(e.target.id==="modal")$("#modal").classList.remove("show")};
$("#clearCart").onclick=()=>{cart={};saveCart();renderCart()};
$("#order").onsubmit=async e=>{e.preventDefault();const text=requestText();try{await navigator.clipboard.writeText(text);alert("Заявка скопирована. Теперь её можно отправить менеджеру удобным способом.")}catch{const area=document.createElement("textarea");area.value=text;document.body.appendChild(area);area.select();document.execCommand("copy");area.remove();alert("Текст заявки подготовлен. Если копирование не сработало, попробуйте ещё раз.")}};
$("#lead").onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const msg="ЗАЯВКА — ГРАДУС БИЗНЕСА\nИмя: "+f.querySelector('input[placeholder="Ваше имя"]').value+"\nТелефон: "+f.querySelector('input[placeholder="Телефон"]').value+"\nКомментарий: "+f.querySelector("textarea").value;try{await navigator.clipboard.writeText(msg);alert("Заявка скопирована. Её можно отправить менеджеру.")}catch{alert("Не удалось скопировать. Попробуйте другой браузер.")}};
updateCount();loadLiveCatalog();

/* Client feedback directly on the website */
const MAX_FEEDBACK_URL="https://max.ru/u/f9LHodD0cOIxkhYlsIOo6ZWWG740hX13s0Nm10WVow3BKWpUriJWQ7-fffE";
const feedbackModal=document.querySelector("#feedbackModal");
const feedbackContext=document.querySelector("#feedbackContext");
const feedbackText=document.querySelector("#feedbackText");
const feedbackFiles=document.querySelector("#feedbackFiles");
const feedbackStatus=document.querySelector("#feedbackStatus");
let feedbackArea="Общее замечание по сайту";
function openFeedback(area){feedbackArea=area||"Общее замечание по сайту";feedbackContext.textContent=feedbackArea;feedbackText.value="";feedbackFiles.value="";document.querySelector("#feedbackFileNames").textContent="Изображения не выбраны";feedbackStatus.textContent="";feedbackModal.classList.add("show");feedbackModal.setAttribute("aria-hidden","false");}
function closeFeedback(){feedbackModal.classList.remove("show");feedbackModal.setAttribute("aria-hidden","true");}
document.querySelectorAll("[data-feedback-area]").forEach(section=>{const button=document.createElement("button");button.type="button";button.className="feedback-section-button";button.textContent="Оставить замечание по этому разделу";button.dataset.feedbackOpen=section.dataset.feedbackArea;const heading=section.querySelector("h2")||section.querySelector("h1");if(heading)heading.insertAdjacentElement("afterend",button);else section.append(button);});
document.querySelector("#feedbackFloat").addEventListener("click",()=>openFeedback("Общее замечание по сайту"));
document.addEventListener("click",e=>{const b=e.target.closest("[data-feedback-open]");if(b)openFeedback(b.dataset.feedbackOpen);});
document.querySelector("#feedbackClose").addEventListener("click",closeFeedback);
document.querySelector("#feedbackCancel").addEventListener("click",closeFeedback);
feedbackModal.addEventListener("click",e=>{if(e.target===feedbackModal)closeFeedback();});
feedbackFiles.addEventListener("change",()=>{const files=Array.from(feedbackFiles.files||[]).filter(f=>f.type.startsWith("image/"));document.querySelector("#feedbackFileNames").textContent=files.length?"Выбрано изображений: "+files.length:"Изображения не выбраны";});
document.querySelector("#feedbackSend").addEventListener("click",async()=>{
 const files=Array.from(feedbackFiles.files||[]).filter(f=>f.type.startsWith("image/"));
 const message="ГРАДУС БИЗНЕСА — замечание с сайта\nРаздел: "+feedbackArea+"\nСтраница: "+location.href+"\n\nЗамечание:\n"+(feedbackText.value.trim()||"Текст не добавлен");
 if(!feedbackText.value.trim()&&!files.length){feedbackStatus.textContent="Напишите замечание или прикрепите изображение.";return;}
 try{
  if(navigator.share&&files.length&&navigator.canShare&&navigator.canShare({files})){await navigator.share({title:"Замечание — ГРАДУС БИЗНЕСА",text:message,files});feedbackStatus.textContent="Выберите MAX в меню отправки и подтвердите отправку.";return;}
  if(navigator.share&&!files.length){await navigator.share({title:"Замечание — ГРАДУС БИЗНЕСА",text:message});feedbackStatus.textContent="Выберите MAX и подтвердите отправку.";return;}
 }catch(err){if(err&&err.name==="AbortError")return;}
 try{await navigator.clipboard.writeText(message);feedbackStatus.textContent=files.length?"Текст скопирован. Откройте MAX и прикрепите изображения вручную.":"Текст скопирован. Откройте MAX и вставьте его в чат.";window.open(MAX_FEEDBACK_URL,"_blank","noopener");}
 catch(err){feedbackStatus.textContent="Скопируйте текст вручную: "+message;window.open(MAX_FEEDBACK_URL,"_blank","noopener");}
});
