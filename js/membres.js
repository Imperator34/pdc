import { supabase } from './supabaseClient.js';
import { estAdministrateur } from './authentification.js';

const listeMembres = document.getElementById('listeMembres');
const recherche = document.getElementById('recherche');
const zoneFiche = document.getElementById('zoneFiche');
const contenuFiche = document.getElementById('contenuFiche');
const actionsFiche = document.getElementById('actionsFiche');
const boutonAjouter = document.getElementById('boutonAjouter');
const fenetreFond = document.getElementById('fenetreFond');
const formulaire = document.getElementById('formulaireMembre');
const titreFormulaire = document.getElementById('titreFormulaire');
const messageFormulaire = document.getElementById('messageFormulaire');
const boutonAnnuler = document.getElementById('boutonAnnuler');

let membres = [];
let membreCourant = null;
let modeEdition = false;
let admin = false;

async function chargerMembres() {
  const { data, error } = await supabase
    .from('membres')
    .select('*')
    .order('nom', { ascending: true });
  if (error) {
    listeMembres.textContent = 'Erreur de chargement : ' + error.message;
    return;
  }
  membres = data || [];
  afficherListe();
}

function afficherListe() {
  const terme = recherche.value.trim().toLowerCase();
  const filtres = membres.filter(m =>
    (m.nom + ' ' + m.prenom).toLowerCase().includes(terme) ||
    (m.prenom + ' ' + m.nom).toLowerCase().includes(terme)
  );
  listeMembres.innerHTML = '';
  if (!filtres.length) {
    listeMembres.textContent = 'Aucun membre trouvé.';
    return;
  }
  filtres.forEach(m => {
    const ligne = document.createElement('div');
    ligne.className = 'ligne-membre' + (m.actif === false ? ' archive' : '');
    ligne.textContent = m.nom.toUpperCase() + ' ' + m.prenom;
    if (m.actif === false) {
      const etiquette = document.createElement('span');
      etiquette.className = 'etiquette';
      etiquette.textContent = 'archivé';
      ligne.append(etiquette);
    }
    ligne.addEventListener('click', () => afficherFiche(m));
    listeMembres.append(ligne);
  });
}

function afficherFiche(m) {
  membreCourant = m;
  contenuFiche.innerHTML = '';
  const lignes = [
    ['Nom', m.nom],
    ['Prénom', m.prenom],
    ['Téléphone', m.telephone || '—'],
    ['E-mail', m.email || '—'],
    ['Statut', m.actif === false ? 'Archivé' : 'Actif']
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

    const boutonArchiver = document.createElement('button');
    boutonArchiver.className = 'bouton secondaire';
    boutonArchiver.textContent = m.actif === false ? 'Réactiver' : 'Archiver';
    boutonArchiver.addEventListener('click', archiverOuReactiver);
    actionsFiche.append(boutonArchiver);
  }
  zoneFiche.classList.add('ouverte');
}

function ouvrirFormulaire(edition) {
  modeEdition = edition;
  messageFormulaire.textContent = '';
  if (edition && membreCourant) {
    titreFormulaire.textContent = 'Modifier le membre';
    document.getElementById('champNom').value = membreCourant.nom || '';
    document.getElementById('champPrenom').value = membreCourant.prenom || '';
    document.getElementById('champTelephone').value = membreCourant.telephone || '';
    document.getElementById('champEmail').value = membreCourant.email || '';
    document.getElementById('champActif').checked = membreCourant.actif !== false;
  } else {
    titreFormulaire.textContent = 'Ajouter un membre';
    formulaire.reset();
    document.getElementById('champActif').checked = true;
  }
  fenetreFond.classList.add('ouverte');
}

function fermerFormulaire() {
  fenetreFond.classList.remove('ouverte');
}

async function enregistrerMembre(e) {
  e.preventDefault();
  const valeurs = {
    nom: document.getElementById('champNom').value.trim(),
    prenom: document.getElementById('champPrenom').value.trim(),
    telephone: document.getElementById('champTelephone').value.trim() || null,
    email: document.getElementById('champEmail').value.trim() || null,
    actif: document.getElementById('champActif').checked
  };
  let resultat;
  if (modeEdition && membreCourant) {
    resultat = await supabase.from('membres').update(valeurs).eq('id', membreCourant.id).select().single();
  } else {
    resultat = await supabase.from('membres').insert(valeurs).select().single();
  }
  if (resultat.error) {
    messageFormulaire.textContent = 'Erreur : ' + resultat.error.message;
    return;
  }
  fermerFormulaire();
  await chargerMembres();
  if (resultat.data) afficherFiche(resultat.data);
}

async function archiverOuReactiver() {
  if (!membreCourant) return;
  const nouvelEtat = membreCourant.actif === false;
  const libelle = nouvelEtat ? 'réactiver' : 'archiver';
  if (!confirm(`Voulez-vous vraiment ${libelle} ce membre ?`)) return;
  const { error } = await supabase
    .from('membres')
    .update({ actif: nouvelEtat })
    .eq('id', membreCourant.id);
  if (error) {
    alert('Erreur : ' + error.message);
    return;
  }
  await chargerMembres();
  const maj = membres.find(m => m.id === membreCourant.id);
  if (maj) afficherFiche(maj);
}

recherche.addEventListener('input', afficherListe);
formulaire.addEventListener('submit', enregistrerMembre);
boutonAnnuler.addEventListener('click', fermerFormulaire);
boutonAjouter.addEventListener('click', () => ouvrirFormulaire(false));

async function demarrer() {
  admin = await estAdministrateur();
  if (admin) boutonAjouter.style.display = 'inline-block';
  await chargerMembres();
}

demarrer();