// Firebase client configuration for Nexify Tech Solutions.
// Firebase web config is public by design; protect data with Firestore Rules and App Check.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC-2CfgunsKXrohHQQskBFCJABNbwpxH1k",
  authDomain: "nexify-60191.firebaseapp.com",
  projectId: "nexify-60191",
  storageBucket: "nexify-60191.firebasestorage.app",
  messagingSenderId: "758096770616",
  appId: "1:758096770616:web:11fc9fe92554e6530718cd"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
