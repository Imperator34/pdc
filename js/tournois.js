// ============================================
// Gestion des tournois (S8)
// Paulhan Darts Club (PDC)
// ============================================

import { supabase } from './supabaseClient.js';
import { estAdministrateur } from './authentification.js';

// Valeurs acceptées par la base (contrainte tournois_format_check)
const formats = [
  { valeur: 'poules_phases_finales', libelle: 'Poules + phases finales' },
  { valeur: 'elimination_directe',   libelle: 'Élimination directe' },
  { valeur: 'double_elimination',    libelle: 'Double élimination' },
  { valeur: 'autre',                 libelle: 'Autre' }
];

const typesJoueurs = [
  { valeur: 1, libelle: 'Individuel' },
  { valeur: 2, libelle: 'Équipe de 2' },
  { valeur: 3, libelle: 'Équipe de 3' },
  { valeur: 4, libelle: 'Équipe de 4' }
];

const statuts = [
  { valeur: 'brouillon',           libelle: 'Brouillon' },
  { valeur: 'inscriptions_ouvertes', libelle: 'Inscriptions ouvertes' },
  { valeur: 'en_cours',            libelle: 'En cours' },
  { valeur: 'termine',             libelle: 'Terminé' }
];

// Éléments de la page
const zoneListe = document.getElementById('listeTournois');
const boutonNouveau = document.getElementById('boutonNouveauTournoi');
const zoneFormulaire = document.getElementById('formulaireTournoi');

// Options d'un menu déroulant
function remplirSelect(select, liste, valeurChoisie) {
  select.innerHTML = liste
    .map(o => `<option value="${o.valeur}"${o.valeur === valeurChoisie ? ' selected' : ''}>${o.libelle}</option>`)
    .join('');
}

// Affiche la liste des tournois
async function afficherListe() {
  const admin = await estAdministrateur();
  if (boutonNouveau) boutonNouveau.style.display = admin ? '' : 'none';

  const { data, error } = await supabase
    .from('tournois')
    .select('*')
    .order('date_debut', { ascending: false });

  if (error) {
    zoneListe.innerHTML = `<p>Erreur : ${error.message}</p>`;
    return;
  }
  if (!data || data.length === 0) {
    zoneListe.innerHTML = '<p>Aucun tournoi pour le moment.</p>';
    return;
  }

  zoneListe.innerHTML = data.map(t => `
    <div class="carte-tournoi">
      <strong>${t.nom}</strong><br>
      ${t.date_debut || ''} · ${t.lieu || ''}<br>
      ${libelleStatut(t.statut)} · ${libelleFormat(t.format)}
      ${admin ? `<div class="actions">
        <button data-modifier="${t.id}">Modifier</button>
        <button data-supprimer="${t.id}">Supprimer</button>
      </div>` : ''}
    </div>
  `).join('');
}

function libelleStatut(v) {
  const s = statuts.find(x => x.valeur === v);
  return s ? s.libelle : v;
}

function libelleFormat(v) {
  const f = formats.find(x => x.valeur === v);
  return f ? f.libelle : v;
}

// Ouvre le formulaire (création ou modification)
async function ouvrirFormulaire(tournoi = null) {
  zoneFormulaire.style.display = '';
  zoneFormulaire.innerHTML = `
    <h2>${tournoi ? 'Modifier le tournoi' : 'Nouveau tournoi'}</h2>
    <label>Nom<br><input id="fNom" type="text" value="${tournoi?.nom || ''}" required></label><br>
    <label>Date de début<br><input id="fDate" type="date" value="${tournoi?.date_debut || ''}"></label><br>
    <label>Lieu<br><input id="fLieu" type="text" value="${tournoi?.lieu || ''}"></label><br>
    <label>Type de joueurs<br><select id="fType"></select></label><br>
    <label>Format<br><select id="fFormat"></select></label><br>
    <label>Statut<br><select id="fStatut"></select></label><br>
    <button id="fEnregistrer">Enregistrer</button>
    <button id="fAnnuler">Annuler</button>
    <p id="fErreur" style="color:#ff7777"></p>
  `;
  remplirSelect(document.getElementById('fType'), typesJoueurs, tournoi?.type_joueurs ?? 1);
  remplirSelect(document.getElementById('fFormat'), formats, tournoi?.format || 'poules_phases_finales');
  remplirSelect(document.getElementById('fStatut'), statuts, tournoi?.statut || 'brouillon');

  document.getElementById('fAnnuler').onclick = () => {
    zoneFormulaire.style.display = 'none';
    zoneFormulaire.innerHTML = '';
  };

  document.getElementById('fEnregistrer').onclick = async () => {
    const erreur = document.getElementById('fErreur');
    const donnees = {
      nom: document.getElementById('fNom').value.trim(),
      date_debut: document.getElementById('fDate').value || null,
      lieu: document.getElementById('fLieu').value.trim() || null,
      type_joueurs: Number(document.getElementById('fType').value),
      format: document.getElementById('fFormat').value,
      statut: document.getElementById('fStatut').value
    };
    if (!donnees.nom) {
      erreur.textContent = 'Le nom est obligatoire.';
      return;
    }
    const resultat = tournoi
      ? await supabase.from('tournois').update(donnees).eq('id', tournoi.id)
      : await supabase.from('tournois').insert(donnees);
    if (resultat.error) {
      erreur.textContent = 'Erreur : ' + resultat.error.message;
      return;
    }
    zoneFormulaire.style.display = 'none';
    zoneFormulaire.innerHTML = '';
    afficherListe();
  };
}

// Actions sur la liste (modifier / supprimer)
zoneListe.addEventListener('click', async (e) => {
  const idModifier = e.target.dataset.modifier;
  const idSupprimer = e.target.dataset.supprimer;

  if (idModifier) {
    const { data } = await supabase.from('tournois').select('*').eq('id', idModifier).single();
    ouvrirFormulaire(data);
  }

  if (idSupprimer) {
    if (!confirm('Supprimer ce tournoi ?')) return;
    const { error } = await supabase.from('tournois').delete().eq('id', idSupprimer);
    if (error) alert('Erreur : ' + error.message);
    afficherListe();
  }
});

if (boutonNouveau) {
  boutonNouveau.addEventListener('click', () => ouvrirFormulaire());
}

afficherListe();