// ============================================
// Menu commun à toutes les pages
// Paulhan Darts Club (PDC)
// ============================================

import { utilisateurConnecte, seDeconnecter } from './authentification.js';

// Liste des pages du menu
// disponible : false = page grisée "bientôt" (passer à true quand la page existe)
const pages = [
  { icone: '🏠', nom: 'Accueil',     fichier: 'index.html',        disponible: true  },
  { icone: '👥', nom: 'Membres',     fichier: 'membres.html',      disponible: true  },
  { icone: '🎯', nom: 'Tournois',    fichier: 'tournois.html',     disponible: true  },
  { icone: '🏆', nom: 'Classements', fichier: 'classements.html',  disponible: false }
];

// Nom de la page affichée (index.html si l'adresse finit par /)
let pageCourante = window.location.pathname.split('/').pop();
if (pageCourante === '') pageCourante = 'index.html';

// Construit les liens du menu
let liensHtml = '';
pages.forEach((page) => {
  if (page.disponible) {
    const actif = page.fichier === pageCourante || (page.fichier === 'tournois.html' && pageCourante === 'inscriptions.html') ? ' class="actif"' : '';
    liensHtml += `<a href="${page.fichier}"${actif}><span>${page.icone}</span>${page.nom}</a>`;
  } else {
    liensHtml += `<span class="bientot"><span>${page.icone}</span>${page.nom}<small>bientôt</small></span>`;
  }
});

// Construit le menu complet
const menuHtml = `
  <div class="barrehaut">
    <button type="button" id="boutonMenu" aria-label="Ouvrir le menu">☰</button>
    <strong>Paulhan Darts Club</strong>
  </div>
  <nav class="menulateral" id="menuLateral">
    <a class="menulogo" href="index.html">
      <img src="public/images/logopdc.png" alt="Logo PDC">
      <span>Paulhan Darts Club</span>
    </a>
    <div class="menuliens">${liensHtml}</div>
    <div class="menubas" id="menuBas"></div>
  </nav>
  <div class="fondmenu" id="fondMenu"></div>
`;

// Place le menu au tout début de la page
document.body.insertAdjacentHTML('afterbegin', menuHtml);

// Ouverture et fermeture du menu (téléphone et tablette)
const menuLateral = document.getElementById('menuLateral');
document.getElementById('boutonMenu').addEventListener('click', () => {
  menuLateral.classList.toggle('ouvert');
});
document.getElementById('fondMenu').addEventListener('click', () => {
  menuLateral.classList.remove('ouvert');
});

// Bas du menu : Connexion ou Se déconnecter
const menuBas = document.getElementById('menuBas');
const utilisateur = await utilisateurConnecte();

if (utilisateur) {
  menuBas.innerHTML = '<button type="button" id="boutonDeconnexion"><span>🚪</span>Se déconnecter</button>';
  document.getElementById('boutonDeconnexion').addEventListener('click', async () => {
    await seDeconnecter();
    window.location.href = 'index.html';
  });
} else {
  menuBas.innerHTML = '<a href="connexion.html"><span>🔐</span>Connexion</a>';
}