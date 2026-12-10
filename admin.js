(() => {
const $ = (s) => document.querySelector(s);
const status = (message) => { $("#globalStatus").textContent = message; };
const url = window.GRADUS_SUPABASE_URL;
const key = window.GRADUS_SUPABASE_KEY;
if (!window.supabase || !url || !key || url.includes("ВСТАВЬТЕ") || key.includes("ВСТАВЬТЕ")) {
  status("Подключение ещё не настроено. Откройте README.md и выполните шаги настройки Supabase.");
  return;
}
const db = window.supabase.createClient(url, key);
let categories = [], products = [];
const bucket = "product-images";
function showWorkspace(user) {
  $("#loginPanel").classList.toggle("admin-hidden", !!user);
  $("#workspace").classList.toggle("admin-hidden", !user);
  $("#logout").classList.toggle("admin-hidden", !user);
}
async function loadAll() {
  status("Загружаю каталог…");
  const [c,p] = await Promise.all([
    db.from("categories").select("*").order("sort_order"),
    db.from("products").select("*").order("sort_order").order("name")
  ]);
  if(c.error || p.error){status("Ошибка загрузки: "+(c.error||p.error).message);return;}
  categories=c.data||[]; products=p.data||[];
  renderCategories(); renderProducts(); fillCategorySelect();
  status("Каталог загружен. Товаров: "+products.length+".");
}
function fillCategorySelect(selected) {
  $("#category").innerHTML=categories.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>').join("");
  if(selected) $("#category").value=selected;
}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderCategories(){
  $("#categoryList").innerHTML=categories.map(c=>'<div class="admin-item"><b>'+escapeHtml(c.name)+'</b><button type="button" data-category-delete="'+c.id+'">Удалить</button></div>').join("")||"<p>Категорий пока нет.</p>";
  document.querySelectorAll("[data-category-delete]").forEach(b=>b.onclick=async()=>{
    if(!confirm("Удалить категорию? Товары останутся в каталоге без категории."))return;
    const {error}=await db.from("categories").delete().eq("id",b.dataset.categoryDelete);
    if(error){status("Не удалось удалить категорию: "+error.message);return;} await loadAll();
  });
  fillCategorySelect();
}
function renderProducts(){
  const q=($("#adminSearch").value||"").toLowerCase();
  const rows=products.filter(p=>(p.name+" "+(p.sku||"")).toLowerCase().includes(q));
  $("#productList").innerHTML=rows.map(p=>{
    const cat=categories.find(c=>c.id===p.category_id);
    return '<div class="admin-item">'+(p.image_url?'<img src="'+escapeHtml(p.image_url)+'" alt="">':'<div style="width:64px;height:64px;background:#e8eef3;border-radius:6px"></div>')+'<div style="flex:1;min-width:160px"><b>'+escapeHtml(p.name)+'</b><small>'+escapeHtml(p.sku||"Без артикула")+' · '+escapeHtml(cat?.name||"Без категории")+' · '+(p.is_active?"Опубликован":"Скрыт")+'</small><small>'+escapeHtml(p.price_label|| (p.price!=null?p.price+" ₽":"Цена не указана"))+'</small></div><button type="button" data-edit="'+p.id+'">Изменить</button><button type="button" data-toggle="'+p.id+'">'+(p.is_active?"Скрыть":"Показать")+'</button><button type="button" data-delete="'+p.id+'">Удалить</button></div>';
  }).join("")||"<p>Товары не найдены.</p>";
  document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editProduct(b.dataset.edit));
  document.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=async()=>{const p=products.find(x=>x.id===b.dataset.toggle);const {error}=await db.from("products").update({is_active:!p.is_active}).eq("id",p.id);if(error){status(error.message);return;}await loadAll();});
  document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Удалить товар без возможности восстановления?"))return;const {error}=await db.from("products").delete().eq("id",b.dataset.delete);if(error){status(error.message);return;}await loadAll();});
}
function resetForm(){
  $("#productForm").reset();$("#productId").value="";$("#active").checked=true;$("#sortOrder").value="100";$("#productHeading").textContent="Добавить товар";$("#saveProduct").textContent="Сохранить товар";
}
function editProduct(id){
  const p=products.find(x=>x.id===id);if(!p)return;
  $("#productId").value=p.id;$("#sku").value=p.sku||"";$("#name").value=p.name;$("#category").value=p.category_id||"";$("#price").value=p.price??"";$("#priceLabel").value=p.price_label||"";$("#description").value=p.description||"";$("#active").checked=p.is_active;$("#sortOrder").value=p.sort_order??100;
  $("#productHeading").textContent="Изменить товар";$("#saveProduct").textContent="Сохранить изменения";window.scrollTo({top:0,behavior:"smooth"});
}
$("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault();$("#loginStatus").textContent="Проверяю данные…";
  const {error}=await db.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});
  if(error){$("#loginStatus").textContent="Войти не удалось: "+error.message;return;}
  const {data:{user}}=await db.auth.getUser();
  const {data:allowed,error:checkError}=await db.rpc("is_catalog_admin");
  if(checkError||!allowed){await db.auth.signOut();$("#loginStatus").textContent="У этой учётной записи нет прав администратора.";return;}
  showWorkspace(user);await loadAll();
});
$("#logout").onclick=async()=>{await db.auth.signOut();showWorkspace(null);status("Вы вышли из панели.");};
$("#categoryForm").addEventListener("submit",async e=>{
  e.preventDefault();const name=$("#categoryName").value.trim();if(!name)return;
  const {error}=await db.from("categories").insert({name,sort_order:(categories.length+1)*10});
  if(error){status("Не удалось добавить категорию: "+error.message);return;}
  $("#categoryName").value="";await loadAll();
});
$("#productForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const id=$("#productId").value;
  const payload={sku:$("#sku").value.trim()||null,name:$("#name").value.trim(),category_id:$("#category").value||null,description:$("#description").value.trim(),price:$("#price").value===""?null:Number($("#price").value),price_label:$("#priceLabel").value.trim(),is_active:$("#active").checked,sort_order:Number($("#sortOrder").value)||100,updated_at:new Date().toISOString()};
  const file=$("#image").files[0];
  if(file){
    if(file.size>10*1024*1024){status("Файл больше 10 МБ. Выберите изображение меньшего размера.");return;}
    const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
    const path=crypto.randomUUID()+"."+ext;
    const {error:uploadError}=await db.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type});
    if(uploadError){status("Ошибка загрузки фото: "+uploadError.message);return;}
    payload.image_url=db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  } else if(!id) payload.image_url="";
  status("Сохраняю товар…");
  const result=id?await db.from("products").update(payload).eq("id",id):await db.from("products").insert(payload);
  if(result.error){status("Ошибка сохранения: "+result.error.message);return;}
  resetForm();await loadAll();status("Товар сохранён.");
});
$("#resetProduct").onclick=resetForm;
$("#adminSearch").addEventListener("input",renderProducts);
db.auth.onAuthStateChange(async(_event,session)=>{
  showWorkspace(session?.user||null);
  if(session?.user){
    const {data:allowed,error}=await db.rpc("is_catalog_admin");
    if(error||!allowed){await db.auth.signOut();showWorkspace(null);status("У этой учётной записи нет прав администратора.");return;}
    await loadAll();
  }
});
db.auth.getSession().then(async({data:{session}})=>{
  showWorkspace(session?.user||null);
  if(session?.user){const {data:allowed}=await db.rpc("is_catalog_admin");if(allowed)await loadAll();else{await db.auth.signOut();showWorkspace(null);}}
});
})();