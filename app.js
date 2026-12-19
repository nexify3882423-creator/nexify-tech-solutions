import { auth, db } from './firebase.js';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, getRedirectResult,
  GoogleAuthProvider, sendEmailVerification, signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  addDoc, collection, doc, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, updateDoc, deleteDoc, where
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const ADMIN_EMAIL = 'whb4912@gmail.com';
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = message => { const el=$('#toast'); if(!el)return; el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),3500); };
const status = (id,message,error=false) => { const el=$('#'+id); if(el){el.textContent=message;el.style.color=error?'#ff9a9a':'#13d5dc';} };
const dateText = ts => ts?.toDate ? ts.toDate().toLocaleString() : 'Just now';
const safeUrl = value => /^https:\/\//i.test(String(value||'')) ? String(value) : '';
$('#year') && ($('#year').textContent=new Date().getFullYear());

// Top navigation authentication dialog.
const authModal = $('#authModal');
const setAuthMode = mode => {
  const login = mode === 'login';
  $('#loginPanel').hidden = !login;
  $('#signupPanel').hidden = login;
  $('#showLogin').classList.toggle('active', login);
  $('#showSignup').classList.toggle('active', !login);
  $('#showLogin').setAttribute('aria-selected', String(login));
  $('#showSignup').setAttribute('aria-selected', String(!login));
  $('#authTitle').innerHTML = login ? 'Welcome to <em>Nexify.</em>' : 'Join <em>Nexify.</em>';
  status('authStatus', '');
};
const openAuth = mode => {
  if (!authModal) return;
  setAuthMode(mode);
  authModal.hidden = false;
  authModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('auth-open');
  (mode === 'login' ? $('#loginForm') : $('#signupForm'))?.querySelector('input')?.focus();
};
const closeAuth = () => {
  if (!authModal) return;
  authModal.hidden = true;
  authModal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('auth-open');
};
$('#openLogin')?.addEventListener('click', () => openAuth('login'));
$('#openSignup')?.addEventListener('click', () => openAuth('signup'));
$('#showLogin')?.addEventListener('click', () => setAuthMode('login'));
$('#showSignup')?.addEventListener('click', () => setAuthMode('signup'));
$('#closeAuth')?.addEventListener('click', closeAuth);
$$('[data-close-auth]').forEach(el => el.addEventListener('click', closeAuth));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAuth(); });


// Mobile navigation and scroll reveals.
const menuToggle=$('#menuToggle'), mainNav=$('#mainNav');
menuToggle?.addEventListener('click',()=>{const open=mainNav.classList.toggle('open');menuToggle.setAttribute('aria-expanded',String(open));});
$$('.main-nav a').forEach(a=>a.addEventListener('click',()=>mainNav?.classList.remove('open')));
const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target);}}),{threshold:.12}) : null;
$$('.reveal').forEach(el=>observer?observer.observe(el):el.classList.add('visible'));

const publicIds=['home','about','services','products','team','portfolio','careers','contact','privacy','terms','account'];
function route(){
  const hash=location.hash.slice(1)||'home', admin=hash==='admin', notFound=!admin&&!publicIds.includes(hash);
  $('#adminView').hidden=!admin; $('#notFound').hidden=!notFound;
  $$('.site-header,.site-footer').forEach(el=>el.hidden=admin||notFound);
  if(admin){window.scrollTo({top:0});refreshAdminView();}
  else if(!notFound){document.getElementById(hash)?.scrollIntoView({behavior:'smooth',block:'start'});}
}
window.addEventListener('hashchange',route); route();

let currentUser=null, isAdmin=false, authReady=false;
const accountState=$('#accountState');
function updateAccountUI(){
  if(!accountState)return;
  if(!currentUser){accountState.innerHTML='<p>You are not signed in. Sign in or create an account to submit a service request and message Nexify.</p>';}
  else accountState.innerHTML=`<p>Signed in as <b>${esc(currentUser.displayName||currentUser.email)}</b>. <button class="text-button" id="customerSignOut" type="button">Sign out</button></p>`;
  $('#customerSignOut')?.addEventListener('click',()=>signOut(auth));
  const requestForm=$('#serviceRequestForm'), chatForm=$('#customerMessageForm');
  if(requestForm)requestForm.hidden=!currentUser;
  if(chatForm)chatForm.hidden=!currentUser;
  if(currentUser){loadMyOrders();loadMyMessages();}
}
async function saveProfile(user, extra={}){
  const ref=doc(db,'userProfiles',user.uid), existing=await getDoc(ref);
  const profile={uid:user.uid, name:user.displayName||extra.name||'', email:(user.email||'').toLowerCase(), photoURL:user.photoURL||'', provider:user.providerData?.[0]?.providerId||'password', lastLoginAt:serverTimestamp()};
  if(existing.exists()) await updateDoc(ref,profile);
  else await setDoc(ref,{...profile,createdAt:serverTimestamp()});
}
const provider=new GoogleAuthProvider();
provider.addScope('email');
provider.addScope('profile');
provider.setCustomParameters({ prompt: 'select_account' });

// Complete Google sign-in if Firebase returned from the redirect flow.
getRedirectResult(auth).then(async result => {
  if (result?.user) {
    await saveProfile(result.user);
    status('authStatus', 'Signed in with Google.');
    toast('Welcome to Nexify.');
  }
}).catch(error => {
  console.error('Google redirect sign-in:', error);
  status('authStatus', 'Google sign-in failed. Check Firebase Authorized domains and Google provider settings.', true);
});
$('#signupForm')?.addEventListener('submit',async e=>{
  e.preventDefault(); const f=e.currentTarget,d=new FormData(f),btn=$('button[type=submit]',f); btn.disabled=true; status('authStatus','Creating your account…');
  try{
    const cred=await createUserWithEmailAndPassword(auth,String(d.get('email')).trim().toLowerCase(),String(d.get('password')));
    await saveProfile(cred.user,{name:String(d.get('name')).trim()}); await sendEmailVerification(cred.user);
    status('authStatus','Account created. Please verify your email, then sign in.'); toast('Account created successfully.'); f.reset();
  }catch(err){
    const msg=err.code==='auth/email-already-in-use'?'This email is already registered. Please log in.':err.code==='auth/weak-password'?'Please choose a stronger password.':'Unable to create your account. Please check your details.';
    status('authStatus',msg,true);
  }finally{btn.disabled=false;}
});
$('#loginForm')?.addEventListener('submit',async e=>{
  e.preventDefault(); const f=e.currentTarget,d=new FormData(f),btn=$('button[type=submit]',f); btn.disabled=true; status('authStatus','Signing in…');
  try{const cred=await signInWithEmailAndPassword(auth,String(d.get('email')).trim().toLowerCase(),String(d.get('password'))); await saveProfile(cred.user); status('authStatus','Signed in successfully.'); toast('Welcome back.');}
  catch(err){const msg=err.code==='auth/user-not-found'||err.code==='auth/invalid-credential'?'No account found with these details. Please sign up or check your password.':err.code==='auth/wrong-password'?'Incorrect password. Please try again.':'Unable to sign in. Please try again.';status('authStatus',msg,true);}
  finally{btn.disabled=false;}
});
$('#googleSignIn')?.addEventListener('click', async () => {
  const button = $('#googleSignIn');
  if (button) button.disabled = true;
  status('authStatus', 'Connecting to Google…');
  try {
    const cred = await signInWithPopup(auth, provider);
    await saveProfile(cred.user);
    status('authStatus', 'Signed in with Google.');
    toast('Welcome to Nexify.');
  } catch (error) {
    console.error('Google popup sign-in:', error);
    // Redirect is a reliable fallback when the browser blocks popups.
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(error.code)) {
      try {
        await signInWithRedirect(auth, provider);
        return;
      } catch (redirectError) {
        console.error('Google redirect fallback:', redirectError);
      }
    }
    const messages = {
      'auth/unauthorized-domain': 'This website domain is not authorized in Firebase Authentication.',
      'auth/operation-not-allowed': 'Google sign-in is not enabled in Firebase Authentication.',
      'auth/popup-closed-by-user': 'Google sign-in was closed before completion.',
      'auth/cancelled-popup-request': 'Another Google sign-in window is already open.'
    };
    status('authStatus', messages[error.code] || 'Google sign-in failed. Check Firebase settings and try again.', true);
  } finally {
    if (button) button.disabled = false;
  }
});

onAuthStateChanged(auth,async user=>{
  currentUser=user; isAdmin=!!user&&user.email?.toLowerCase()===ADMIN_EMAIL;
  authReady=true; updateAccountUI();
  if(user){try{await saveProfile(user);}catch(e){console.warn('Profile sync:',e);}}
  if(location.hash==='#admin')updateAdminState();
});

$('#careerForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f),btn=$('button[type=submit]',f);btn.disabled=true;status('careerStatus','Sending application…');try{await addDoc(collection(db,'careerApplications'),{name:String(d.get('name')||'').trim(),email:String(d.get('email')||'').trim().toLowerCase(),area:String(d.get('area')||'').trim(),createdAt:serverTimestamp(),source:'website'});f.reset();status('careerStatus','Thank you. Your application has been submitted.');}catch(err){console.error(err);status('careerStatus','Unable to submit your application. Please email whb4912@gmail.com.',true);}finally{btn.disabled=false;}});

// Contact requests require a signed-in customer; requests are saved to the admin queue.
$('#contactForm')?.addEventListener('submit',async e=>{
  e.preventDefault(); if(!currentUser){status('contactStatus','Please sign in or create an account before submitting a request.',true);location.hash='#account';return;}
  const f=e.currentTarget,d=new FormData(f),btn=$('button[type=submit]',f);btn.disabled=true;status('contactStatus','Submitting your request…');
  try{await addDoc(collection(db,'serviceOrders'),{uid:currentUser.uid,name:currentUser.displayName||'',email:currentUser.email,service:String(d.get('service')||''),details:String(d.get('message')||''),budget:'',status:'Pending',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});f.reset();status('contactStatus','Your service request has been submitted. Track it in your account.');toast('Request submitted.');loadMyOrders();}
  catch(err){console.error(err);status('contactStatus','We could not submit your request. Please try again.',true);}finally{btn.disabled=false;}
});
$('#serviceRequestForm')?.addEventListener('submit',async e=>{
  e.preventDefault();if(!currentUser){toast('Please sign in first.');return;}const f=e.currentTarget,d=new FormData(f),btn=$('button[type=submit]',f);btn.disabled=true;
  try{await addDoc(collection(db,'serviceOrders'),{uid:currentUser.uid,name:currentUser.displayName||String(d.get('name')||''),email:currentUser.email,service:String(d.get('service')||''),details:String(d.get('details')||''),budget:String(d.get('budget')||''),status:'Pending',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});f.reset();toast('Your service request has been placed.');loadMyOrders();}
  catch(err){console.error(err);status('requestStatus','Unable to submit your request. Please try again.',true);}finally{btn.disabled=false;}
});
$('#customerMessageForm')?.addEventListener('submit',async e=>{
  e.preventDefault();if(!currentUser)return;const f=e.currentTarget,d=new FormData(f),message=String(d.get('message')||'').trim();if(!message)return;
  try{await addDoc(collection(db,'customerMessages'),{uid:currentUser.uid,email:currentUser.email,name:currentUser.displayName||'',sender:'customer',message,createdAt:serverTimestamp(),read:false});f.reset();loadMyMessages();toast('Message sent.');}
  catch(err){console.error(err);status('customerMessageStatus','Message could not be sent.',true);}
});
async function loadMyOrders(){if(!currentUser||!$('#myOrders'))return;try{const snap=await getDocs(query(collection(db,'serviceOrders'),where('uid','==',currentUser.uid),orderBy('createdAt','desc'),limit(30)));$('#myOrders').innerHTML=snap.empty?'<p>No service requests yet.</p>':snap.docs.map(s=>{const d=s.data();return `<article class="account-item"><b>${esc(d.service)}</b><span class="status-pill">${esc(d.status||'Pending')}</span><p>${esc(d.details)}</p><small>${dateText(d.createdAt)}</small></article>`}).join('');}catch(e){console.warn(e);$('#myOrders').textContent='Your requests could not be loaded.';}}
async function loadMyMessages(){if(!currentUser||!$('#myMessages'))return;try{const snap=await getDocs(query(collection(db,'customerMessages'),where('uid','==',currentUser.uid),orderBy('createdAt','asc'),limit(100)));$('#myMessages').innerHTML=snap.empty?'<p>No messages yet.</p>':snap.docs.map(s=>{const d=s.data();return `<article class="chat-item ${d.sender==='admin'?'from-admin':'from-customer'}"><b>${d.sender==='admin'?'Nexify Support':'You'}</b><p>${esc(d.message)}</p><small>${dateText(d.createdAt)}</small></article>`}).join('');}catch(e){console.warn(e);}}

async function loadPublicProducts(){
  const target=$('#additionalProducts');if(!target)return;
  try{const snap=await getDocs(query(collection(db,'products'),where('published','==',true),orderBy('createdAt','desc'),limit(24)));
    if(snap.empty){target.innerHTML='';return;}
    target.innerHTML=snap.docs.map(s=>{const p=s.data(),links=[['Website',p.websiteUrl],['Google Play',p.playStoreUrl],['App Store',p.appStoreUrl],['GitHub',p.githubUrl]].filter(x=>safeUrl(x[1]));return `<article class="additional-product">${safeUrl(p.imageUrl)?`<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">`:''}<small>${esc(p.category||'Digital Product')}</small><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p>${p.priceLabel?`<b>${esc(p.priceLabel)}</b>`:''}<div class="product-links">${links.map(x=>`<a href="${esc(safeUrl(x[1]))}" target="_blank" rel="noopener noreferrer">${x[0]} ↗</a>`).join('')}</div></article>`;}).join('');
  }catch(e){console.warn('Products:',e);}
}
loadPublicProducts();

// Admin authentication and dashboard.
const loginPanel=$('#adminLoginPanel'),dashboard=$('#adminDashboard'),logoutButton=$('#adminLogout');
function updateAdminState(){const allowed=isAdmin&&currentUser?.emailVerified;loginPanel.hidden=!!allowed;dashboard.hidden=!allowed;logoutButton.hidden=!allowed;if(isAdmin&&!currentUser.emailVerified)status('adminStatus','Please verify the administrator email address before accessing the dashboard.',true);if(allowed)loadAdminData();}
async function refreshAdminView(){
 if(!authReady){loginPanel.hidden=true;dashboard.hidden=true;return;}
 updateAdminState();
}
$('#adminRefresh')?.addEventListener('click',()=>loadAdminData());
$('#cancelProductEdit')?.addEventListener('click',resetProductForm);
function resetProductForm(){
 const f=$('#productForm'); if(!f)return;
 f.reset(); f.elements.productId.value='';
 $('#saveProductButton').textContent='Save product';
 $('#cancelProductEdit').hidden=true;
 status('productStatus','');
}
$('#adminLoginForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f),btn=$('button[type=submit]',f);btn.disabled=true;status('adminStatus','Signing in…');try{await signInWithEmailAndPassword(auth,String(d.get('email')).trim().toLowerCase(),String(d.get('password')));if(auth.currentUser?.email?.toLowerCase()!==ADMIN_EMAIL){await signOut(auth);throw new Error('not-admin');}if(!auth.currentUser.emailVerified){await sendEmailVerification(auth.currentUser);throw new Error('verify-email');}status('adminStatus','Administrator signed in.');}catch(err){status('adminStatus',err.message==='not-admin'?'This account is not authorized.':err.message==='verify-email'?'Please verify the administrator email. A verification email has been sent.':'Sign-in failed. Check your email and password.',true);}finally{btn.disabled=false;}});
logoutButton?.addEventListener('click',()=>signOut(auth));
async function loadAdminData(){
 if(!isAdmin||!currentUser?.emailVerified)return;
 try{
  const [users,orders,messages,inquiries,careers,products]=await Promise.all([
   getDocs(query(collection(db,'userProfiles'),orderBy('createdAt','desc'),limit(200))),
   getDocs(query(collection(db,'serviceOrders'),orderBy('createdAt','desc'),limit(200))),
   getDocs(query(collection(db,'customerMessages'),orderBy('createdAt','desc'),limit(200))),
   getDocs(query(collection(db,'inquiries'),orderBy('createdAt','desc'),limit(100))),
   getDocs(query(collection(db,'careerApplications'),orderBy('createdAt','desc'),limit(100))),
   getDocs(query(collection(db,'products'),orderBy('createdAt','desc'),limit(100)))
  ]);
  $('#adminStats').innerHTML=[['Registered users',users.size],['Service orders',orders.size],['Messages',messages.size],['Products',products.size]].map(([a,b])=>`<div class="admin-stat"><b>${b}</b><span>${a}</span></div>`).join('');
  $('#adminUsers').innerHTML=users.empty?'No registered users yet.':users.docs.map(s=>{const d=s.data();return `<div class="admin-row"><span><b>${esc(d.name||'Customer')}</b><br>${esc(d.email)}</span><small>${dateText(d.createdAt)}</small></div>`}).join('');
  $('#adminOrders').innerHTML=orders.empty?'No service orders yet.':orders.docs.map(s=>{const d=s.data();return `<article class="admin-row admin-order"><div><b>${esc(d.service)}</b><p>${esc(d.name)} · ${esc(d.email)}</p><p>${esc(d.details)}</p><small>${dateText(d.createdAt)}</small></div><div><select class="order-status" data-id="${s.id}"><option ${d.status==='Pending'?'selected':''}>Pending</option><option ${d.status==='In Progress'?'selected':''}>In Progress</option><option ${d.status==='Completed'?'selected':''}>Completed</option><option ${d.status==='Cancelled'?'selected':''}>Cancelled</option></select><button class="small-action reply-order" data-uid="${esc(d.uid)}" data-email="${esc(d.email)}">Message customer</button><button class="small-action delete-order" data-id="${s.id}">Delete</button></div></article>`}).join('');
  $$('.order-status').forEach(el=>el.addEventListener('change',async()=>{try{await updateDoc(doc(db,'serviceOrders',el.dataset.id),{status:el.value,updatedAt:serverTimestamp()});toast('Order status updated.');}catch(e){toast('Could not update order.');}}));
  $$('.reply-order').forEach(el=>el.addEventListener('click',()=>{const email=el.dataset.email;const text=prompt(`Write a message to ${email}:`);if(text?.trim())sendAdminMessage(el.dataset.uid,email,text.trim());}));
  $$('.delete-order').forEach(b=>b.addEventListener('click',async()=>{if(confirm('Permanently delete this service request?')){await deleteDoc(doc(db,'serviceOrders',b.dataset.id));loadAdminData();}}));
  $('#adminMessages').innerHTML=messages.empty?'No customer messages yet.':messages.docs.map(s=>{const d=s.data();return `<article class="admin-row"><div><b>${esc(d.sender==='admin'?'Nexify Support':(d.name||'Customer'))}</b> · ${esc(d.email)}<p>${esc(d.message)}</p><small>${dateText(d.createdAt)}</small></div>${d.sender==='customer'?`<button class="small-action message-reply" data-uid="${esc(d.uid)}" data-email="${esc(d.email)}">Reply</button>`:''}</article>`}).join('');
  $$('.message-reply').forEach(el=>el.addEventListener('click',()=>{const text=prompt(`Reply to ${el.dataset.email}:`);if(text?.trim())sendAdminMessage(el.dataset.uid,el.dataset.email,text.trim());}));
  $('#productList').innerHTML=products.empty?'No products added yet.':products.docs.map(s=>{const d=s.data();return `<div class="admin-row"><span><b>${esc(d.name)}</b><br>${esc(d.category||'Product')} · ${d.published?'Published':'Hidden'}<br>${esc(d.description)}</span><div class="admin-row-actions"><button class="small-action edit-product" data-id="${s.id}">Edit</button><button class="small-action toggle-product" data-id="${s.id}" data-published="${!!d.published}">${d.published?'Unpublish':'Publish'}</button><button class="small-action delete-product" data-id="${s.id}">Delete</button></div></div>`}).join('');
  $$('.edit-product').forEach(b=>b.addEventListener('click',()=>{const s=products.docs.find(x=>x.id===b.dataset.id);if(!s)return;const d=s.data(),f=$('#productForm');for(const key of ['name','category','description','imageUrl','websiteUrl','playStoreUrl','appStoreUrl','githubUrl','price','priceLabel'])if(f.elements[key])f.elements[key].value=d[key]??'';f.elements.published.checked=!!d.published;f.elements.productId.value=s.id;$('#saveProductButton').textContent='Update product';$('#cancelProductEdit').hidden=false;f.scrollIntoView({behavior:'smooth',block:'center'});}));
  $$('.toggle-product').forEach(b=>b.addEventListener('click',async()=>{await updateDoc(doc(db,'products',b.dataset.id),{published:b.dataset.published!=='true',updatedAt:serverTimestamp()});loadAdminData();loadPublicProducts();}));
  $$('.delete-product').forEach(b=>b.addEventListener('click',async()=>{if(confirm('Delete this product?')){await deleteDoc(doc(db,'products',b.dataset.id));loadAdminData();loadPublicProducts();}}));
  $('#inquiryList').innerHTML=inquiries.empty?'No enquiries.':inquiries.docs.map(s=>{const d=s.data();return `<div class="admin-row"><span><b>${esc(d.name)}</b> · ${esc(d.email)}<p>${esc(d.service)} — ${esc(d.message)}</p><small>${dateText(d.createdAt)}</small></span><div class="admin-row-actions"><a class="small-action" href="mailto:${encodeURIComponent(d.email)}?subject=${encodeURIComponent('Nexify enquiry follow-up')}">Email</a><button class="small-action delete-inquiry" data-id="${s.id}">Delete</button></div></div>`}).join('');
  $$('.delete-inquiry').forEach(b=>b.addEventListener('click',async()=>{if(confirm('Delete this enquiry?')){await deleteDoc(doc(db,'inquiries',b.dataset.id));loadAdminData();}}));
  $('#careerList').innerHTML=careers.empty?'No applications.':careers.docs.map(s=>{const d=s.data();return `<div class="admin-row"><span><b>${esc(d.name)}</b> · ${esc(d.email)}<p>${esc(d.area)}</p><small>${dateText(d.createdAt)}</small></span><div class="admin-row-actions"><a class="small-action" href="mailto:${encodeURIComponent(d.email)}?subject=${encodeURIComponent('Nexify career application')}">Email</a><button class="small-action delete-career" data-id="${s.id}">Delete</button></div></div>`}).join('');
  $$('.delete-career').forEach(b=>b.addEventListener('click',async()=>{if(confirm('Delete this application?')){await deleteDoc(doc(db,'careerApplications',b.dataset.id));loadAdminData();}}));
 }catch(e){console.error(e);status('adminDataStatus','Unable to load dashboard data. Deploy the updated Firestore rules and create required indexes if prompted.',true);}
}
async function sendAdminMessage(uid,email,message){try{await addDoc(collection(db,'customerMessages'),{uid,email,sender:'admin',name:'Nexify Support',message,createdAt:serverTimestamp(),read:false});await addDoc(collection(db,'mailQueue'),{to:email,subject:'A new message from Nexify Tech Solutions',text:message,createdAt:serverTimestamp()});toast('Reply saved. Email delivery requires the configured mail function.');loadAdminData();}catch(e){console.error(e);toast('Could not send the reply.');}}
$('#productForm')?.addEventListener('submit',async e=>{
 e.preventDefault();
 if(!isAdmin||!currentUser?.emailVerified){status('productStatus','Administrator access required.',true);return;}
 const f=e.currentTarget,d=new FormData(f),btn=$('#saveProductButton');
 btn.disabled=true;status('productStatus','Saving product…');
 try{
  const price=String(d.get('price')||'').trim();
  const payload={
   name:String(d.get('name')||'').trim(),
   description:String(d.get('description')||'').trim(),
   category:String(d.get('category')||'Digital Product'),
   imageUrl:safeUrl(d.get('imageUrl')),
   websiteUrl:safeUrl(d.get('websiteUrl')),
   playStoreUrl:safeUrl(d.get('playStoreUrl')),
   appStoreUrl:safeUrl(d.get('appStoreUrl')),
   githubUrl:safeUrl(d.get('githubUrl')),
   price:price?Number(price):null,
   priceLabel:String(d.get('priceLabel')||''),
   published:d.get('published')==='on',
   updatedAt:serverTimestamp()
  };
  const productId=String(d.get('productId')||'').trim();
  if(productId){await updateDoc(doc(db,'products',productId),payload);status('productStatus','Product updated successfully.');}
  else{await addDoc(collection(db,'products'),{...payload,createdAt:serverTimestamp()});status('productStatus','Product added successfully.');}
  resetProductForm();loadAdminData();loadPublicProducts();
 }catch(err){console.error(err);status('productStatus','Could not save product. Check Firestore rules and required fields.',true);}
 finally{btn.disabled=false;}
});
