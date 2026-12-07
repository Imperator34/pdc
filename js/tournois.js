// ============================================
// Gestion des tournois (S8)
// Paulhan Darts Club (PDC)
// ============================================

import { supabase } from './supabaseClient.js';
import { estAdministrateur } from './authentification.js';

const formats = {
  poules_phases_finales: 'Poules + phases finales',
  elimination_directe: 'Élimination directe',
  double_elimination: 'Double élimination',
  autre: 'Autre'
};

const types = {
  individuel: 'Individuel',
  equipe2: 'Équipe de 2',
  equipe3: 'Équipe de 3',
  equipe4: 'Équipe de 4'
};

const statuts = {
  brouillon: 'Brouillon',
  inscriptions: 'Inscriptions ouvertes',
  en_cours: 'En cours',
  termine: 'Terminé'
};

const zoneListe = document.getElementById('listeTournois');
const boutonAjouter = document.getElementById('boutonAjouter');
const fenetreFond = document.getElementById('fenetreFond');
const formulaire = document.getElementById('formulaireTournoi');
const titreFormulaire = document.getElementById('titreFormulaire');
const messageFormulaire = document.getElementById('messageFormulaire');
const boutonAnnuler = document.getElementById('boutonAnnuler');
const recherche = document.getElementById('recherche');

let tournoiEnCours = null;
let tousLesTournois = [];
let estAdmin = false;

function ouvrirFenetre(tournoi = null) {
  tournoiEnCours = tournoi;
  titreFormulaire.textContent = tournoi ? 'Modifier le tournoi' : 'Nouveau tournoi';
  messageFormulaire.textContent = '';
  document.getElementById('champNom').value = tournoi?.nom || '';
  document.getElementById('champDate').value = tournoi?.date_tournoi || '';
  document.getElementById('champLieu').value = tournoi?.lieu || '';
  document.getElementById('champType').value = tournoi?.type_participation || 'individuel';
  document.getElementById('champFormat').value = tournoi?.format || 'poules_phases_finales';
  document.getElementById('champQualifies').value = tournoi?.qualifies_par_poule ?? 2;
  document.getElementById('champPetiteFinale').checked = !!tournoi?.petite_finale;
  document.getElementById('champStatut').value = tournoi?.statut || 'brouillon';
  document.getElementById('champPlacesMax').value = tournoi?.places_max ?? '';
  fenetreFond.classList.add('ouverte');
}

function fermerFenetre() {
  fenetreFond.classList.remove('ouverte');
  tournoiEnCours = null;
}

function libelleStatut(v) { return statuts[v] || v; }
function libelleFormat(v) { return formats[v] || v; }

function afficherLignes(liste) {
  if (!liste.length) {
    zoneListe.innerHTML = '<p class="discret">Aucun tournoi.</p>';
    return;
  }
  zoneListe.innerHTML = liste.map(t => {
    const demarre = t.statut === 'en_cours' || t.statut === 'termine';
    return `
      <div class="ligne-tournoi${t.statut === 'termine' ? ' termine' : ''}">
        <div>
          <strong>${t.nom}</strong>
          <div class="details">${t.date_tournoi || ''} · ${t.lieu || ''} · ${types[t.type_participation] || ''}${t.places_max != null ? ` · Places : ${t.places_max}` : ''}</div>
        </div>
        <div>
          <span class="etiquette">${libelleStatut(t.statut)}</span>
          <span class="etiquette">${libelleFormat(t.format)}</span>
        </div>
        <div class="actions" style="width:100%">
          <a class="bouton secondaire" href="inscriptions.html?id=${encodeURIComponent(t.id)}">Inscriptions</a>
          ${estAdmin ? `<button class="bouton secondaire" data-modifier="${t.id}">Modifier</button>
          ${demarre ? '' : `<button class="bouton secondaire" data-supprimer="${t.id}">Supprimer</button>`}` : ''}
        </div>
      </div>`;
  }).join('');
}

function filtrer() {
  const q = recherche.value.trim().toLowerCase();
  if (!q) return afficherLignes(tousLesTournois);
  afficherLignes(tousLesTournois.filter(t =>
    (t.nom || '').toLowerCase().includes(q) || (t.lieu || '').toLowerCase().includes(q)
  ));
}

async function chargerTournois() {
  estAdmin = await estAdministrateur();
  boutonAjouter.style.display = estAdmin ? 'inline-block' : 'none';

  const { data, error } = await supabase
    .from('tournois')
    .select('*')
    .order('date_tournoi', { ascending: false });

  if (error) {
    zoneListe.innerHTML = `<p>Erreur : ${error.message}</p>`;
    return;
  }
  tousLesTournois = data || [];
  filtrer();
}

boutonAjouter.addEventListener('click', () => ouvrirFenetre());
boutonAnnuler.addEventListener('click', fermerFenetre);
recherche.addEventListener('input', filtrer);

formulaire.addEventListener('submit', async (e) => {
  e.preventDefault();
  const donnees = {
    nom: document.getElementById('champNom').value.trim(),
    date_tournoi: document.getElementById('champDate').value,
    lieu: document.getElementById('champLieu').value.trim() || null,
    type_participation: document.getElementById('champType').value,
    format: document.getElementById('champFormat').value,
    qualifies_par_poule: Number(document.getElementById('champQualifies').value) || 2,
    petite_finale: document.getElementById('champPetiteFinale').checked,
    statut: document.getElementById('champStatut').value,
    places_max: document.getElementById('champPlacesMax').value === '' ? null : Number(document.getElementById('champPlacesMax').value)
  };

  const resultat = tournoiEnCours
    ? await supabase.from('tournois').update(donnees).eq('id', tournoiEnCours.id)
    : await supabase.from('tournois').insert(donnees);

  if (resultat.error) {
    messageFormulaire.textContent = 'Erreur : ' + resultat.error.message;
    return;
  }
  fermerFenetre();
  chargerTournois();
});

zoneListe.addEventListener('click', async (e) => {
  const idModifier = e.target.dataset.modifier;
  const idSupprimer = e.target.dataset.supprimer;

  if (idModifier) {
    const tournoi = tousLesTournois.find(t => String(t.id) === idModifier);
    ouvrirFenetre(tournoi);
  }

  if (idSupprimer) {
    if (!confirm('Supprimer ce tournoi ?')) return;
    const { error } = await supabase.from('tournois').delete().eq('id', idSupprimer);
    if (error) alert('Erreur : ' + error.message);
    chargerTournois();
  }
});

chargerTournois();