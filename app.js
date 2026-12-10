const data=[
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
function draw(){
 const list=data.filter(p=>(cat==="Все"||p[2]===cat)&&p.join(" ").toLowerCase().includes(q.toLowerCase()));
 $("#results").textContent="Найдено: "+list.length+" · демонстрационный каталог";
 $("#products").innerHTML=list.map(p=>'<article class="product"><div class="pic">'+p[4]+'</div><small>'+p[0]+' · '+p[2]+'</small><h3>'+p[1]+'</h3><strong>'+p[3]+'</strong><button data-sku="'+p[0]+'">Добавить в заявку</button></article>').join("")||"Ничего не найдено";
 document.querySelectorAll("[data-sku]").forEach(b=>b.onclick=()=>{cart[b.dataset.sku]=(cart[b.dataset.sku]||0)+1;saveCart();b.textContent="Добавлено ✓";setTimeout(()=>b.textContent="Добавить в заявку",1000)});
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
updateCount();draw();