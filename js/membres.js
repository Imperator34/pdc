// ============================================
// Liste et fiche des membres
// Paulhan Darts Club (PDC)
// ============================================

import { supabase } from './supabaseClient.js';
import { estAdministrateur } from './authentification.js';

const listeHtml = document.getElementById('listeMembres');
const rechercheHtml = document.getElementById('recherche');
const boutonAjouter = document.getElementById('boutonAjouter');
const zoneFiche = document.getElementById('zoneFiche');

let tousLesMembres = [];
let estAdmin = false;

// Chargement des membres depuis la base, triés par nom
async function chargerMembres() {
  const { data, error } = await supabase
    .from('membres')
    .select('*')
    .order('nom', { ascending: true });

  if (error) {
    listeHtml.innerHTML = `<p class="message">🔴 Erreur : ${error.message}</p>`;
    return;
  }
  tousLesMembres = data;
  afficherListe();
}

// Affichage de la liste, filtrée par la recherche
function afficherListe() {
  const texte = rechercheHtml.value.trim().toLowerCase();
  const filtres = tousLesMembres.filter((m) =>
    (m.nom + ' ' + m.prenom).toLowerCase().includes(texte) ||
    (m.prenom + ' ' + m.nom).toLowerCase().includes(texte)
  );

  if (filtres.length === 0) {
    listeHtml.innerHTML = '<p class="message">Aucun membre trouvé.</p>';
    return;
  }

  listeHtml.innerHTML = filtres.map((m) => `
    <div class="ligne-membre ${m.actif ? '' : 'archive'}" data-id="${m.id}">
      <strong>${m.nom.toUpperCase()}</strong> ${m.prenom}
      ${m.actif ? '' : '<span class="etiquette">archivé</span>'}
    </div>
  `).join('');
}

rechercheHtml.addEventListener('input', afficherListe);

// Clic sur un membre : ouvre la fiche
listeHtml.addEventListener('click', (e) => {
  const ligne = e.target.closest('.ligne-membre');
  if (!ligne) return;
  const membre = tousLesMembres.find((m) => m.id == ligne.dataset.id);
  afficherFiche(membre);
});

// Affiche la fiche (lecture seule pour les visiteurs)
function afficherFiche(membre) {
  zoneFiche.innerHTML = `
    <h2>${membre.prenom} ${membre.nom.toUpperCase()}</h2>
    <p class="message">Statut : ${membre.actif ? '🟢 actif' : '⚪ archivé'}</p>
    <p class="message">Membre depuis : ${new Date(membre.cree_le).toLocaleDateString('fr-FR')}</p>
    ${estAdmin ? '<p class="message">🔧 Modification disponible à l\'étape suivante.</p>' : ''}
  `;
  zoneFiche.classList.add('ouverte');
}

// Bouton "Ajouter" : visible uniquement pour les admins
async function initialiser() {
  estAdmin = await estAdministrateur();
  if (estAdmin) {
    boutonAjouter.style.display = 'inline-block';
  }
  await chargerMembres();
}

initialiser();