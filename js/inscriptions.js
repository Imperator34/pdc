// ============================================
// Gestion des inscriptions aux tournois (S9 bis)
// Paulhan Darts Club (PDC)
// ============================================
import { supabase } from './supabaseClient.js';
import { estAdministrateur } from './authentification.js';

const idTournoi = new URLSearchParams(window.location.search).get('id');
const nomTournoi = document.getElementById('nomTournoi');
const detailsTournoi = document.getElementById('detailsTournoi');
const compteurPlaces = document.getElementById('compteurPlaces');
const jaugeRemplissage = document.getElementById('jaugeRemplissage');
const barreRemplissage = document.getElementById('barreRemplissage');
const messagePage = document.getElementById('messagePage');
const listeInscrits = document.getElementById('listeInscrits');
const recherche = document.getElementById('rechercheInscrits');
const zoneFormulaires = document.getElementById('zoneFormulaires');
const formulaireMembre = document.getElementById('formulaireMembre');
const formulaireInvite = document.getElementById('formulaireInvite');
const selectionMembre = document.getElementById('selectionMembre');
const selectionInviteConnue = document.getElementById('selectionInviteConnue');
const messageMembre = document.getElementById('messageMembre');
const messageInvite = document.getElementById('messageInvite');
const champsInvite = {
  nom: document.getElementById('inviteNom'),
  prenom: document.getElementById('invitePrenom'),
  club: document.getElementById('inviteClub'),
  telephone: document.getElementById('inviteTelephone'),
  email: document.getElementById('inviteEmail')
};

let tournoi = null;
let inscriptions = [];
let membres = [];
let invites = [];
let admin = false;
let droitsOuverts = false;
let operationEnCours = false;

function echapper(valeur) {
  return String(valeur ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function messageErreur(action, erreur) {
  const detail = erreur?.message ? ` (${erreur.message})` : '';
  return `${action}${detail}`;
}
function statutLisible(statut) {
  return ({brouillon:'Brouillon', inscriptions:'Inscriptions ouvertes', en_cours:'En cours', termine:'Terminé'})[statut] || statut || 'Non renseigné';
}
function estEnAttente(inscription) {
  return inscription.statut === 'attente';
}
function inscriptionsConfirmees() {
  return inscriptions.filter(i => !estEnAttente(i));
}
function placesPleines() {
  return tournoi?.places_max != null && inscriptionsConfirmees().length >= Number(tournoi.places_max);
}
function actualiserAcces() {
  droitsOuverts = !!tournoi && ['brouillon', 'inscriptions'].includes(tournoi.statut);
  zoneFormulaires.hidden = !(admin && droitsOuverts);
  if (!tournoi) return;
  if (!droitsOuverts) {
    messagePage.textContent = 'Les inscriptions et désinscriptions sont fermées : elles ne sont possibles que lorsque le tournoi est en brouillon ou que les inscriptions sont ouvertes.';
  } else if (!admin) {
    messagePage.textContent = 'Consultation publique : seuls les administrateurs peuvent inscrire ou désinscrire des participants.';
  } else {
    messagePage.textContent = '';
  }
}
function afficherCompteur() {
  const confirmes = inscriptionsConfirmees().length;
  const attente = inscriptions.filter(estEnAttente).length;
  if (tournoi?.places_max == null) {
    compteurPlaces.textContent = `${confirmes} inscrits, places illimitées${attente ? ` · ${attente} en liste d’attente` : ''}`;
    jaugeRemplissage.hidden = true;
    return;
  }
  const maximum = Math.max(0, Number(tournoi.places_max) || 0);
  compteurPlaces.textContent = `${confirmes} / ${maximum} places${attente ? ` · ${attente} en liste d’attente` : ''}`;
  jaugeRemplissage.hidden = false;
  const taux = maximum > 0 ? Math.min(100, (confirmes / maximum) * 100) : 100;
  barreRemplissage.style.width = `${taux}%`;
  barreRemplissage.classList.toggle('presque-plein', taux >= 75 && taux < 100);
  barreRemplissage.classList.toggle('complet', taux >= 100);
  jaugeRemplissage.setAttribute('aria-valuenow', String(confirmes));
  jaugeRemplissage.setAttribute('aria-valuemax', String(maximum));
  jaugeRemplissage.setAttribute('aria-label', `${confirmes} places utilisées sur ${maximum}`);
}
function dateTri(valeur) {
  const date = valeur ? new Date(valeur).getTime() : 0;
  return Number.isFinite(date) ? date : 0;
}
function detailsInscrits() {
  return inscriptions.map(inscription => {
    const membre = inscription.membre_id == null ? null : membres.find(m => String(m.id) === String(inscription.membre_id));
    const invite = inscription.invite_id == null ? null : invites.find(v => String(v.id) === String(inscription.invite_id));
    const personne = membre || invite;
    return {inscription, personne, invite, type:membre ? 'Membre' : 'Invité', nom:personne?.nom || 'Participant', prenom:personne?.prenom || '', club:invite?.club_origine || ''};
  }).sort((a, b) => Number(estEnAttente(a.inscription)) - Number(estEnAttente(b.inscription)) || dateTri(a.inscription.inscrit_le) - dateTri(b.inscription.inscrit_le));
}
function afficherListe() {
  const terme = recherche.value.trim().toLocaleLowerCase('fr');
  const details = detailsInscrits().filter(x => `${x.nom} ${x.prenom} ${x.club}`.toLocaleLowerCase('fr').includes(terme));
  if (!details.length) {
    listeInscrits.innerHTML = `<p class="discret">${inscriptions.length ? 'Aucun inscrit ne correspond à la recherche.' : 'Aucun inscrit pour le moment.'}</p>`;
    return;
  }
  let groupeCourant = null;
  listeInscrits.innerHTML = details.map(x => {
    const groupe = estEnAttente(x.inscription) ? 'attente' : 'confirme';
    const titre = groupe === 'attente' ? '<h3 class="titre-attente">Liste d’attente</h3>' : '';
    const ligne = `
      ${groupe !== groupeCourant ? titre : ''}
      <div class="ligne-inscrit">
        <div><strong>${echapper(x.nom)} ${echapper(x.prenom)}</strong>
          <span class="etiquette">${groupe === 'attente' ? 'En attente' : x.type}</span>
          ${x.type === 'Invité' && x.club ? `<div class="details">Club d’origine : ${echapper(x.club)}</div>` : ''}
        </div>
        ${admin && droitsOuverts ? `<button type="button" class="bouton secondaire" data-desinscrire="${echapper(x.inscription.id)}">Désinscrire</button>` : ''}
      </div>`;
    groupeCourant = groupe;
    return ligne;
  }).join('');
}
function actualiserMembresDisponibles() {
  const inscrits = new Set(inscriptions.filter(i => i.membre_id != null).map(i => String(i.membre_id)));
  const disponibles = membres.filter(m => m.actif !== false && !inscrits.has(String(m.id)));
  selectionMembre.innerHTML = '<option value="">Choisir un membre…</option>' + disponibles.map(m => `<option value="${echapper(m.id)}">${echapper(m.nom)} ${echapper(m.prenom)}</option>`).join('');
  if (!disponibles.length) messageMembre.textContent = 'Tous les membres actifs sont déjà inscrits.';
  else messageMembre.textContent = '';
  formulaireMembre.querySelector('button[type="submit"]').disabled = !disponibles.length || operationEnCours;
}
function actualiserInvitesMemorises() {
  selectionInviteConnue.innerHTML = '<option value="">Nouvel invité…</option>' + invites
    .slice().sort((a,b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'))
    .map(invite => `<option value="${echapper(invite.id)}">${echapper(invite.nom)} ${echapper(invite.prenom)}${invite.club_origine ? ` · ${echapper(invite.club_origine)}` : ''}</option>`).join('');
}
async function chargerDonnees() {
  if (!idTournoi) {
    nomTournoi.textContent = 'Tournoi introuvable';
    messagePage.textContent = 'Aucun identifiant de tournoi n’a été indiqué dans l’adresse.';
    return;
  }
  const resultTournoi = await supabase.from('tournois').select('*').eq('id', idTournoi).maybeSingle();
  if (resultTournoi.error || !resultTournoi.data) {
    nomTournoi.textContent = 'Tournoi introuvable';
    messagePage.textContent = messageErreur('Impossible de charger le tournoi.', resultTournoi.error);
    return;
  }
  tournoi = resultTournoi.data;
  nomTournoi.textContent = tournoi.nom || 'Tournoi sans nom';
  detailsTournoi.textContent = `${tournoi.date_tournoi || 'Date non renseignée'} · ${tournoi.lieu || 'Lieu non renseigné'} · ${statutLisible(tournoi.statut)}`;
  const [resInscriptions, resMembres, resInvites] = await Promise.all([
    supabase.from('inscriptions').select('id,tournoi_id,membre_id,invite_id,inscrit_le,statut').eq('tournoi_id', idTournoi),
    supabase.from('membres').select('id,nom,prenom,actif').order('nom', {ascending:true}),
    supabase.from('invites').select('id,nom,prenom,club_origine,telephone,email').order('nom', {ascending:true})
  ]);
  const erreur = resInscriptions.error || resMembres.error || resInvites.error;
  if (erreur) {
    messagePage.textContent = messageErreur('Impossible de charger la liste des inscriptions.', erreur);
    return;
  }
  inscriptions = resInscriptions.data || [];
  membres = resMembres.data || [];
  invites = resInvites.data || [];
  afficherCompteur();
  actualiserAcces();
  afficherListe();
  actualiserMembresDisponibles();
  actualiserInvitesMemorises();
}
async function verifierAvantInscription() {
  if (!admin) throw new Error('Seuls les administrateurs peuvent gérer les inscriptions.');
  if (!droitsOuverts) throw new Error('Les inscriptions sont fermées pour ce statut de tournoi.');
  await chargerDonnees();
  if (!droitsOuverts) throw new Error('Les inscriptions sont fermées pour ce statut de tournoi.');
}
function inscrireStatut() {
  return placesPleines() ? 'attente' : 'confirme';
}
function formaterDateFr(dateTexte) {
  const match = String(dateTexte || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : (dateTexte || 'Date non renseignée');
}
function texteListeWhatsApp() {
  const details = detailsInscrits();
  const personneTexte = x => `${x.nom} ${x.prenom}${x.type === 'Invité' ? ` (invité${x.club ? `, ${x.club}` : ''})` : ''}`;
  const confirmes = details.filter(x => !estEnAttente(x.inscription));
  const attente = details.filter(x => estEnAttente(x.inscription));
  const lignes = [tournoi?.nom || 'Tournoi', formaterDateFr(tournoi?.date_tournoi), tournoi?.lieu || 'Lieu non renseigné', '', ...confirmes.map((x,i) => `${i+1}. ${personneTexte(x)}`)];
  if (attente.length) lignes.push('', 'Liste d’attente', ...attente.map((x,i) => `${i+1}. ${personneTexte(x)}`));
  return lignes.join('\n');
}
async function copierTexte(texte) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(texte); return; } catch (_) { /* Essayer la méthode de compatibilité ci-dessous. */ }
  }
  const textarea = document.createElement('textarea');
  textarea.value = texte;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copiee = document.execCommand('copy');
  textarea.remove();
  if (!copiee) throw new Error('La copie n’a pas pu être effectuée par ce navigateur.');
}
function preRemplirInvite() {
  const invite = invites.find(v => String(v.id) === selectionInviteConnue.value);
  if (!invite) return;
  champsInvite.nom.value = invite.nom || '';
  champsInvite.prenom.value = invite.prenom || '';
  champsInvite.club.value = invite.club_origine || '';
  champsInvite.telephone.value = invite.telephone || '';
  champsInvite.email.value = invite.email || '';
}
function identiteNormalisee(nom, prenom) {
  return `${nom.trim()} ${prenom.trim()}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');
}
formulaireMembre.addEventListener('submit', async e => {
  e.preventDefault();
  if (operationEnCours) return;
  const membreId = selectionMembre.value;
  if (!membreId) { messageMembre.textContent = 'Veuillez choisir un membre.'; return; }
  operationEnCours = true; actualiserMembresDisponibles(); messageMembre.textContent = 'Inscription en cours…';
  try {
    await verifierAvantInscription();
    if (inscriptions.some(i => String(i.membre_id) === String(membreId))) throw new Error('Ce membre est déjà inscrit à ce tournoi.');
    const statut = inscrireStatut();
    const { error } = await supabase.from('inscriptions').insert({tournoi_id:idTournoi, membre_id:membreId, invite_id:null, statut});
    if (error) throw error;
    messageMembre.textContent = statut === 'attente' ? 'Le tournoi est complet : le membre a été ajouté à la liste d’attente.' : 'Membre inscrit avec succès.';
    await chargerDonnees();
  } catch (error) { messageMembre.textContent = messageErreur('Inscription impossible.', error); }
  finally { operationEnCours = false; actualiserMembresDisponibles(); }
});
selectionInviteConnue.addEventListener('change', preRemplirInvite);
formulaireInvite.addEventListener('submit', async e => {
  e.preventDefault();
  if (operationEnCours) return;
  const nom = champsInvite.nom.value.trim();
  const prenom = champsInvite.prenom.value.trim();
  if (!nom || !prenom) { messageInvite.textContent = 'Le nom et le prénom de l’invité sont obligatoires.'; return; }
  operationEnCours = true;
  const bouton = formulaireInvite.querySelector('button[type="submit"]'); bouton.disabled = true;
  messageInvite.textContent = 'Inscription en cours…';
  try {
    await verifierAvantInscription();
    let invite = invites.find(v => identiteNormalisee(v.nom || '', v.prenom || '') === identiteNormalisee(nom, prenom));
    if (!invite) {
      const { data, error } = await supabase.from('invites').insert({
        nom, prenom,
        club_origine:champsInvite.club.value.trim() || null,
        telephone:champsInvite.telephone.value.trim() || null,
        email:champsInvite.email.value.trim() || null
      }).select('id,nom,prenom,club_origine,telephone,email').single();
      if (error) throw error;
      invite = data;
    }
    if (inscriptions.some(i => String(i.invite_id) === String(invite.id))) throw new Error('Cet invité est déjà inscrit à ce tournoi.');
    const statut = inscrireStatut();
    const { error:erreurInscription } = await supabase.from('inscriptions').insert({tournoi_id:idTournoi, membre_id:null, invite_id:invite.id, statut});
    if (erreurInscription) throw erreurInscription;
    formulaireInvite.reset();
    messageInvite.textContent = statut === 'attente' ? 'Le tournoi est complet : l’invité a été ajouté à la liste d’attente.' : 'Invité ajouté et inscrit avec succès.';
    await chargerDonnees();
  } catch (error) {
    messageInvite.textContent = messageErreur('Ajout de l’invité impossible.', error);
  } finally { operationEnCours = false; bouton.disabled = false; }
});
listeInscrits.addEventListener('click', async e => {
  const bouton = e.target.closest('[data-desinscrire]');
  if (!bouton || !admin || !droitsOuverts || operationEnCours) return;
  const inscription = inscriptions.find(i => String(i.id) === bouton.dataset.desinscrire);
  if (!inscription) return;
  if (!confirm('Désinscrire ce participant ? La fiche invité sera conservée pour les prochaines inscriptions.')) return;
  operationEnCours = true;
  try {
    await chargerDonnees();
    if (!droitsOuverts) throw new Error('Les désinscriptions sont fermées pour ce statut de tournoi.');
    const inscriptionFraiche = inscriptions.find(i => String(i.id) === String(inscription.id));
    if (!inscriptionFraiche) throw new Error('Cette inscription n’existe plus.');
    const { error } = await supabase.from('inscriptions').delete().eq('id', inscriptionFraiche.id);
    if (error) throw error;
    let notificationPromotion = '';
    if (!estEnAttente(inscriptionFraiche)) {
      const { data:attentes, error:erreurAttentes } = await supabase.from('inscriptions').select('id,membre_id,invite_id,inscrit_le').eq('tournoi_id', idTournoi).eq('statut', 'attente').order('inscrit_le', {ascending:true}).limit(1);
      if (erreurAttentes) throw erreurAttentes;
      const premiereAttente = attentes?.[0];
      if (premiereAttente) {
        const { error:erreurPromotion } = await supabase.from('inscriptions').update({statut:'confirme'}).eq('id', premiereAttente.id);
        if (erreurPromotion) throw erreurPromotion;
        const personne = premiereAttente.membre_id != null
          ? membres.find(m => String(m.id) === String(premiereAttente.membre_id))
          : invites.find(v => String(v.id) === String(premiereAttente.invite_id));
        const coordonnees = premiereAttente.invite_id != null && personne
          ? [personne.telephone, personne.email].filter(Boolean).join(' · ')
          : '';
        notificationPromotion = `${personne?.nom || 'Participant'} ${personne?.prenom || ''} est passé de la liste d’attente à inscrit — pense à le prévenir${coordonnees ? ` (${coordonnees})` : ''}.`;
      }
    }
    await chargerDonnees();
    messagePage.textContent = notificationPromotion || 'Désinscription effectuée.';
  } catch (error) { messagePage.textContent = messageErreur('Désinscription impossible.', error); }
  finally { operationEnCours = false; }
});
document.getElementById('copierListe').addEventListener('click', async () => {
  try {
    await copierTexte(texteListeWhatsApp());
    messagePage.textContent = 'La liste des inscrits a été copiée pour WhatsApp.';
  } catch (error) { messagePage.textContent = messageErreur('Copie impossible.', error); }
});
recherche.addEventListener('input', afficherListe);
async function demarrer() {
  admin = await estAdministrateur();
  await chargerDonnees();
}
demarrer().catch(error => { messagePage.textContent = messageErreur('Erreur de chargement.', error); });
