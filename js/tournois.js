// ============================================
// Gestion des tournois (création, modification, suppression)
// Paulhan Darts Club (PDC)
// ============================================

import { supabase } from './supabaseClient.js';
import { estAdministrateur } from './authentification.js';

const listeTournois = document.getElementById('listeTournois');
const recherche = document.getElementById('recherche');
const zoneFiche = document.getElementById('zoneFiche');
const contenuFiche = document.getElementById('contenuFiche');
const actionsFiche = document.getElementById('actionsFiche');
const boutonAjouter = document.getElementById('boutonAjouter');
const fenetreFond = document.getElementById('fenetreFond');
const formulaire = document.getElementById('formulaireTournoi');
const titreFormulaire = document.getElementById('titreFormulaire');
const messageFormulaire = document.getElementById('messageFormulaire');
const boutonAnnuler = document.getElementById('boutonAnnuler');

let tournois = [];
let tournoiCourant = null;
let modeEdition = false;
let admin = false;

const libellesType = {
  individuel: 'Individuel',
  equipe2: 'Équipe de 2',
  equipe3: 'Équipe de 3',
  equipe4: 'Équipe de 4'
};

const libellesFormat = {
  poules_finales: 'Poules + phases finales',
  elimination_directe: 'Élimination directe',
  double_elimination: 'Double élimination'
};

const libellesStatut = {
  brouillon: 'Brouillon',
  inscriptions_ouvertes: 'Inscriptions ouvertes',
  en_cours: 'En cours',
  termine: 'Terminé'
};

// Renvoie l'id de la saison active, ou la crée si aucune n'existe
async function saisonActive() {
  const { data } = await supabase
    .from('saisons')
    .select('id')
    .eq('active', true)
    .maybeSingle();
  if (data) return data.id;

  const annee = new Date().getFullYear();
  const { data: nouvelle, error } = await supabase
    .from('saisons')
    .insert({
      libelle: `Saison ${annee}-${annee + 1}`,
      date_debut: `${annee}-09-01`,
      date_fin: `${annee + 1}-08-31`,
      active: true
    })
    .select('id')
    .single();
  if (error) return null;
  return nouvelle.id;
}

async function chargerTournois() {
  const { data, error } = await supabase
    .from('tournois')
    .select('*')
    .order('date_tournoi', { ascending: false });
  if (error) {
    listeTournois.textContent = 'Erreur de chargement : ' + error.message;
    return;
  }
  tournois = data || [];
  afficherListe();
}

function afficherListe() {
  const terme = recherche.value.trim().toLowerCase();
  const filtres = tournois.filter(t =>
    (t.nom || '').toLowerCase().includes(terme) ||
    (t.lieu || '').toLowerCase().includes(terme)
  );
  listeTournois.innerHTML = '';
  if (!filtres.length) {
    listeTournois.textContent = 'Aucun tournoi trouvé.';
    return;
  }
  filtres.forEach(t => {
    const ligne = document.createElement('div');
    ligne.className = 'ligne-tournoi' + (t.statut === 'termine' ? ' termine' : '');

    const gauche = document.createElement('div');
    const titre = document.createElement('strong');
    titre.textContent = t.nom;
    const details = document.createElement('div');
    details.className = 'details';
    details.textContent = formaterDate(t.date_tournoi) + (t.lieu ? ' · ' + t.lieu : '') +
      ' · ' + (libellesType[t.type_participation] || t.type_participation);
    gauche.append(titre, details);

    const etiquette = document.createElement('span');
    etiquette.className = 'etiquette';
    etiquette.textContent = libellesStatut[t.statut] || t.statut;

    ligne.append(gauche, etiquette);
    ligne.addEventListener('click', () => afficherFiche(t));
    listeTournois.append(ligne);
  });
}

function formaterDate(date) {
  if (!date) return '—';
  const [a, m, j] = date.split('-');
  return `${j}/${m}/${a}`;
}

function afficherFiche(t) {
  tournoiCourant = t;
  contenuFiche.innerHTML = '';
  const lignes = [
    ['Nom', t.nom],
    ['Date', formaterDate(t.date_tournoi)],
    ['Lieu', t.lieu || '—'],
    ['Type', libellesType[t.type_participation] || t.type_participation],
    ['Format', libellesFormat[t.format] || t.format],
    ['Format de match', (t.manches_gagnantes || '—') + ' manches gagnantes'],
    ['Qualifiés par poule', t.qualifies_par_poule ?? '—'],
    ['Petite finale', t.petite_finale ? 'Oui' : 'Non'],
    ['Statut', libellesStatut[t.statut] || t.statut]
  ];
  lignes.forEach(([libelle, valeur]) => {
    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = libelle + ' : ';
    p.append(strong, document.createTextNode(valeur));
    contenuFiche.append(p);
  });

  actionsFiche.innerHTML = '';
  if (admin) {
    const boutonModifier = document.createElement('button');
    boutonModifier.className = 'bouton';
    boutonModifier.textContent = 'Modifier';
    boutonModifier.addEventListener('click', () => ouvrirFormulaire(true));
    actionsFiche.append(boutonModifier);

    // Suppression autorisée seulement si le tournoi n'a pas démarré
    if (t.statut === 'brouillon' || t.statut === 'inscriptions_ouvertes') {
      const boutonSupprimer = document.createElement('button');
      boutonSupprimer.className = 'bouton secondaire';
      boutonSupprimer.textContent = 'Supprimer';
      boutonSupprimer.addEventListener('click', supprimerTournoi);
      actionsFiche.append(boutonSupprimer);
    }
  }
  zoneFiche.classList.add('ouverte');
}

async function ouvrirFormulaire(edition) {
  modeEdition = edition;
  messageFormulaire.textContent = '';
  if (edition && tournoiCourant) {
    titreFormulaire.textContent = 'Modifier le tournoi';
    document.getElementById('champNom').value = tournoiCourant.nom || '';
    document.getElementById('champDate').value = tournoiCourant.date_tournoi || '';
    document.getElementById('champLieu').value = tournoiCourant.lieu || '';
    document.getElementById('champType').value = tournoiCourant.type_participation || 'individuel';
    document.getElementById('champFormat').value = tournoiCourant.format || 'poules_finales';
    document.getElementById('champManches').value = String(tournoiCourant.manches_gagnantes || 3);
    document.getElementById('champQualifies').value = tournoiCourant.qualifies_par_poule ?? 2;
    document.getElementById('champPetiteFinale').checked = !!tournoiCourant.petite_finale;
    document.getElementById('champStatut').value = tournoiCourant.statut || 'brouillon';
  } else {
    titreFormulaire.textContent = 'Nouveau tournoi';
    formulaire.reset();
    document.getElementById('champQualifies').value = 2;
    document.getElementById('champStatut').value = 'brouillon';
  }
  fenetreFond.classList.add('ouverte');
}

function fermerFormulaire() {
  fenetreFond.classList.remove('ouverte');
}

async function enregistrerTournoi(e) {
  e.preventDefault();
  const valeurs = {
    nom: document.getElementById('champNom').value.trim(),
    date_tournoi: document.getElementById('champDate').value,
    lieu: document.getElementById('champLieu').value.trim() || null,
    type_participation: document.getElementById('champType').value,
    format: document.getElementById('champFormat').value,
    manches_gagnantes: parseInt(document.getElementById('champManches').value, 10),
    qualifies_par_poule: parseInt(document.getElementById('champQualifies').value, 10) || 2,
    petite_finale: document.getElementById('champPetiteFinale').checked,
    statut: document.getElementById('champStatut').value
  };

  let resultat;
  if (modeEdition && tournoiCourant) {
    resultat = await supabase.from('tournois').update(valeurs).eq('id', tournoiCourant.id).select().single();
  } else {
    const saison = await saisonActive();
    if (!saison) {
      messageFormulaire.textContent = 'Erreur : impossible de créer la saison.';
      return;
    }
    valeurs.saison_id = saison;
    resultat = await supabase.from('tournois').insert(valeurs).select().single();
  }

  if (resultat.error) {
    messageFormulaire.textContent = 'Erreur : ' + resultat.error.message;
    return;
  }
  fermerFormulaire();
  await chargerTournois();
  if (resultat.data) afficherFiche(resultat.data);
}

async function supprimerTournoi() {
  if (!tournoiCourant) return;
  if (!confirm(`Voulez-vous vraiment supprimer le tournoi « ${tournoiCourant.nom} » ?`)) return;
  const { error } = await supabase.from('tournois').delete().eq('id', tournoiCourant.id);
  if (error) {
    alert('Erreur : ' + error.message);
    return;
  }
  zoneFiche.classList.remove('ouverte');
  tournoiCourant = null;
  await chargerTournois();
}

recherche.addEventListener('input', afficherListe);
formulaire.addEventListener('submit', enregistrerTournoi);
boutonAnnuler.addEventListener('click', fermerFormulaire);
boutonAjouter.addEventListener('click', () => ouvrirFormulaire(false));

async function demarrer() {
  admin = await estAdministrateur();
  if (admin) boutonAjouter.style.display = 'inline-block';
  await chargerTournois();
}

demarrer();