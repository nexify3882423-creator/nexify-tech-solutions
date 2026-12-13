// Firebase client configuration for Nexify Tech Solutions.
// Firebase web config is public by design; protect data with Firestore Rules and App Check.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDr2KkppsbQNuoKzi72tjSE2FSMyeT4Ggk",
  authDomain: "nexify-8bc28.firebaseapp.com",
  projectId: "nexify-8bc28",
  storageBucket: "nexify-8bc28.firebasestorage.app",
  messagingSenderId: "574415495533",
  appId: "1:574415495533:web:2d2e99617e21efb4d13a64"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
