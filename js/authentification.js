// ============================================
// Connexion / déconnexion des administrateurs
// Paulhan Darts Club (PDC)
// ============================================

import { supabase } from './supabaseClient.js';

// Connecte l'utilisateur avec son e-mail et son mot de passe
export async function seConnecter(email, motDePasse) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email,
    password: motDePasse
  });
  if (error) {
    return { ok: false, message: 'E-mail ou mot de passe incorrect.' };
  }
  return { ok: true, utilisateur: data.user };
}

// Déconnecte l'utilisateur
export async function seDeconnecter() {
  await supabase.auth.signOut();
}

// Renvoie l'utilisateur connecté (ou null si personne)
export async function utilisateurConnecte() {
  const { data } = await supabase.auth.getUser();
  return data.user;
}

// Vérifie que l'utilisateur connecté est bien dans la table administrateurs
export async function estAdministrateur() {
  const utilisateur = await utilisateurConnecte();
  if (!utilisateur) return false;
  const { data, error } = await supabase
    .from('administrateurs')
    .select('id')
    .eq('id', utilisateur.id)
    .maybeSingle();
  return !error && data !== null;
}

// ----- Gestion du formulaire de connexion.html -----
const formulaire = document.getElementById('formConnexion');

if (formulaire) {
  const zoneMessage = document.getElementById('message');

  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    zoneMessage.style.color = '#aab6d3';
    zoneMessage.textContent = '⏳ Connexion en cours…';

    const email = document.getElementById('email').value.trim();
    const motDePasse = document.getElementById('motdepasse').value;

    const resultat = await seConnecter(email, motDePasse);
    if (!resultat.ok) {
      zoneMessage.style.color = '#ff7777';
      zoneMessage.textContent = '🔴 ' + resultat.message;
      return;
    }

    const admin = await estAdministrateur();
    if (!admin) {
      await seDeconnecter();
      zoneMessage.style.color = '#ff7777';
      zoneMessage.textContent = "🔴 Ce compte n'est pas administrateur.";
      return;
    }

    zoneMessage.style.color = '#75d9a1';
    zoneMessage.textContent = '🟢 Connexion réussie ! Bienvenue.';
    setTimeout(() => {
      window.location.href = 'index.html';
    }, 800);
  });
}