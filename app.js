import { auth, db } from "./firebase.js";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { addDoc, collection, getDocs, query, orderBy, limit, serverTimestamp, deleteDoc, doc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const ADMIN_EMAIL = "whb4912@gmail.com"; // Must match the administrator email allowed in firestore.rules.
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const toast = (message) => { const el=$("#toast"); if(!el)return; el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),3200); };
const status = (id, message, error=false) => { const el=$("#"+id); if(el){el.textContent=message;el.style.color=error?"#ff9a9a":"#13d5dc";} };
$("#year").textContent = new Date().getFullYear();

// Mobile navigation
const menuToggle=$("#menuToggle"), mainNav=$("#mainNav");
menuToggle?.addEventListener("click",()=>{const open=mainNav.classList.toggle("open");menuToggle.setAttribute("aria-expanded",String(open));});
$$(".main-nav a").forEach(a=>a.addEventListener("click",()=>{mainNav.classList.remove("open");menuToggle.setAttribute("aria-expanded","false");}));

// Reveal-on-scroll animation, with a graceful fallback for reduced motion.
const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("visible");observer.unobserve(entry.target);}}),{threshold:.12}) : null;
function observeReveals(){ $$(".reveal").forEach(el=>{if(observer)observer.observe(el);else el.classList.add("visible");}); }
observeReveals();

// Client-side hash navigation between public sections, legal pages and private admin route.
const publicIds=["home","about","services","products","team","portfolio","careers","contact","privacy","terms"];
function route(){
  const hash=location.hash.replace("#","")||"home";
  const admin=hash==="admin", notFound=!admin&&!publicIds.includes(hash);
  $("#adminView").hidden=!admin;
  $("#notFound").hidden=!notFound;
  $$(".site-header,.site-footer").forEach(el=>el.hidden=admin||notFound);
  if(!admin&&!notFound){document.getElementById(hash)?.scrollIntoView({behavior:"smooth",block:"start"});}
  if(admin){window.scrollTo({top:0,behavior:"smooth"});refreshAdminView();}
  if(notFound)window.scrollTo({top:0,behavior:"smooth"});
}
window.addEventListener("hashchange",route);
if(location.hash)route();

// Store form submissions in Firestore. Do not put private keys in browser code.
async function submitPublicForm(formId, collectionName, statusId, extraFields=[]){
  const form=$("#"+formId); if(!form)return;
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const data=new FormData(form);
    if(data.get("website"))return; // Honeypot.
    const button=$('button[type="submit"]',form); const old=button.textContent;
    button.disabled=true;button.textContent="Sending…";status(statusId,"");
    try{
      const payload={name:String(data.get("name")||"").trim(),email:String(data.get("email")||"").trim().toLowerCase(),createdAt:serverTimestamp(),source:"website"};
      extraFields.forEach(key=>payload[key]=String(data.get(key)||"").trim());
      await addDoc(collection(db,collectionName),payload);
      form.reset();status(statusId,"Thank you — your details have been submitted.");
      toast("Submission received successfully.");
    }catch(error){console.error(error);status(statusId,"We couldn't submit this right now. Please email whb4912@gmail.com.",true);}
    finally{button.disabled=false;button.textContent=old;}
  });
}
submitPublicForm("contactForm","inquiries","contactStatus",["service","message"]);
submitPublicForm("careerForm","careerApplications","careerStatus",["area"]);
loadPublicProducts();
async function loadPublicProducts(){
  try{
    const snapshot=await getDocs(query(collection(db,"products"),orderBy("createdAt","desc"),limit(12)));
    const target=$("#additionalProducts");
    if(!target||snapshot.empty)return;
    target.innerHTML=snapshot.docs.map(item=>{
      const product=item.data();
      const link=product.url && /^https:\/\//i.test(product.url)
        ? `<a href="${escapeHTML(product.url)}" target="_blank" rel="noopener noreferrer">Explore product ↗</a>` : "";
      return `<article class="additional-product"><h3>${escapeHTML(product.name||"")}</h3><p>${escapeHTML(product.description||"")}</p>${link}</article>`;
    }).join("");
  }catch(error){console.warn("Public product list could not be loaded:",error);}
}

// Admin dashboard is reachable only through #admin; access is enforced by Firebase Authentication + Firestore Rules.
let currentUser=null, adminLoaded=false;
const loginPanel=$("#adminLoginPanel"), dashboard=$("#adminDashboard"), logoutButton=$("#adminLogout");
onAuthStateChanged(auth,user=>{
  currentUser=user;
  adminLoaded=true;
  updateAdminState();
});
function updateAdminState(){
  const allowed=currentUser&&currentUser.email?.toLowerCase()===ADMIN_EMAIL.toLowerCase();
  loginPanel.hidden=!!allowed;
  dashboard.hidden=!allowed;
  logoutButton.hidden=!allowed;
  if(currentUser&&!allowed){signOut(auth).catch(console.error);status("adminStatus","This account is not authorized.",true);}
  if(allowed)loadAdminData();
}
async function refreshAdminView(){if(adminLoaded)updateAdminState();}
$("#adminLoginForm")?.addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget;const data=new FormData(form);
  const button=$('button[type="submit"]',form);button.disabled=true;status("adminStatus","Signing in…");
  try{await signInWithEmailAndPassword(auth,String(data.get("email")).trim(),String(data.get("password")));status("adminStatus","Signed in.");}
  catch(error){console.error(error);status("adminStatus","Sign-in failed. Check your email and password.",true);}
  finally{button.disabled=false;}
});
logoutButton?.addEventListener("click",()=>signOut(auth).then(()=>toast("Signed out.")));
async function loadAdminData(){
  if(!currentUser||currentUser.email?.toLowerCase()!==ADMIN_EMAIL.toLowerCase())return;
  try{
    const [inquiries,careers,products]=await Promise.all([
      getDocs(query(collection(db,"inquiries"),orderBy("createdAt","desc"),limit(20))),
      getDocs(query(collection(db,"careerApplications"),orderBy("createdAt","desc"),limit(20))),
      getDocs(query(collection(db,"products"),orderBy("createdAt","desc"),limit(30)))
    ]);
    $("#adminStats").innerHTML=`<div class="admin-stat"><b>${inquiries.size}</b><span>Recent inquiries</span></div><div class="admin-stat"><b>${careers.size}</b><span>Career applications</span></div><div class="admin-stat"><b>${products.size}</b><span>Products listed</span></div>`;
    $("#inquiryList").innerHTML=inquiries.empty?"No inquiries yet.":inquiries.docs.map(s=>{const d=s.data();return `<div class="admin-row"><span><b>${escapeHTML(d.name||"")}</b><br>${escapeHTML(d.email||"")} · ${escapeHTML(d.service||"")}<br>${escapeHTML(d.message||"")}</span><small>${formatDate(d.createdAt)}</small></div>`}).join("");
    $("#productList").innerHTML=products.empty?"No additional products yet.":products.docs.map(s=>{const d=s.data();return `<div class="admin-row"><span><b>${escapeHTML(d.name||"")}</b><br>${escapeHTML(d.description||"")}</span><button class="delete-product" data-id="${s.id}" type="button">Delete</button></div>`}).join("");
    $$(".delete-product").forEach(button=>button.addEventListener("click",async()=>{if(!confirm("Delete this product?"))return;try{await deleteDoc(doc(db,"products",button.dataset.id));loadAdminData();}catch(e){toast("Could not delete product.");}}));
  }catch(error){console.error(error);$("#inquiryList").textContent="Unable to load data. Check Firestore rules and indexes.";}
}
$("#productForm")?.addEventListener("submit",async event=>{
  event.preventDefault();if(!currentUser||currentUser.email?.toLowerCase()!==ADMIN_EMAIL.toLowerCase())return;
  const form=event.currentTarget,data=new FormData(form),button=$('button[type="submit"]',form);button.disabled=true;status("productStatus","Saving…");
  try{await addDoc(collection(db,"products"),{name:String(data.get("name")).trim(),description:String(data.get("description")).trim(),url:String(data.get("url")||"").trim(),createdAt:serverTimestamp()});form.reset();status("productStatus","Product added.");loadAdminData();}
  catch(error){console.error(error);status("productStatus","Could not save product. Check Firestore rules.",true);}
  finally{button.disabled=false;}
});
function escapeHTML(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function formatDate(timestamp){try{return timestamp?.toDate?timestamp.toDate().toLocaleDateString():"";}catch{return"";}}
