// ============================================
// Gestion des inscriptions aux tournois (S9)
// Paulhan Darts Club (PDC)
// ============================================
import { supabase } from './supabaseClient.js';
import { estAdministrateur } from './authentification.js';

const idTournoi = new URLSearchParams(window.location.search).get('id');
const nomTournoi = document.getElementById('nomTournoi');
const detailsTournoi = document.getElementById('detailsTournoi');
const compteurPlaces = document.getElementById('compteurPlaces');
const messagePage = document.getElementById('messagePage');
const listeInscrits = document.getElementById('listeInscrits');
const recherche = document.getElementById('rechercheInscrits');
const zoneFormulaires = document.getElementById('zoneFormulaires');
const formulaireMembre = document.getElementById('formulaireMembre');
const formulaireInvite = document.getElementById('formulaireInvite');
const selectionMembre = document.getElementById('selectionMembre');
const messageMembre = document.getElementById('messageMembre');
const messageInvite = document.getElementById('messageInvite');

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
function placesPleines() {
  return tournoi?.places_max != null && inscriptions.length >= Number(tournoi.places_max);
}
function actualiserAcces() {
  droitsOuverts = !!tournoi && ['brouillon', 'inscriptions'].includes(tournoi.statut);
  zoneFormulaires.hidden = !(admin && droitsOuverts && !placesPleines());
  if (!tournoi) return;
  if (!droitsOuverts) {
    messagePage.textContent = 'Les inscriptions et désinscriptions sont fermées : elles ne sont possibles que lorsque le tournoi est en brouillon ou que les inscriptions sont ouvertes.';
  } else if (placesPleines()) {
    messagePage.textContent = 'Le tournoi est complet : aucune nouvelle inscription n’est possible. Les administrateurs peuvent toutefois désinscrire un participant.';
  } else if (!admin) {
    messagePage.textContent = 'Consultation publique : seuls les administrateurs peuvent inscrire ou désinscrire des participants.';
  } else {
    messagePage.textContent = '';
  }
}
function afficherCompteur() {
  if (tournoi?.places_max == null) compteurPlaces.textContent = `${inscriptions.length} inscrits, places illimitées`;
  else compteurPlaces.textContent = `${inscriptions.length} / ${tournoi.places_max} places`;
}
function afficherListe() {
  const terme = recherche.value.trim().toLocaleLowerCase('fr');
  const details = inscriptions.map(i => {
    const membre = i.membre_id == null ? null : membres.find(m => String(m.id) === String(i.membre_id));
    const invite = i.invite_id == null ? null : invites.find(v => String(v.id) === String(i.invite_id));
    const personne = membre || invite;
    return { inscription:i, personne, type:membre ? 'Membre' : 'Invité', nom:personne?.nom || 'Participant', prenom:personne?.prenom || '', club:invite?.club_origine || '' };
  }).filter(x => `${x.nom} ${x.prenom} ${x.club}`.toLocaleLowerCase('fr').includes(terme));

  if (!details.length) {
    listeInscrits.innerHTML = `<p class="discret">${inscriptions.length ? 'Aucun inscrit ne correspond à la recherche.' : 'Aucun inscrit pour le moment.'}</p>`;
    return;
  }
  listeInscrits.innerHTML = details.map(x => `
    <div class="ligne-inscrit">
      <div><strong>${echapper(x.nom)} ${echapper(x.prenom)}</strong>
        <span class="etiquette">${x.type}</span>
        ${x.type === 'Invité' && x.club ? `<div class="details">Club d’origine : ${echapper(x.club)}</div>` : ''}
      </div>
      ${admin && droitsOuverts ? `<button type="button" class="bouton secondaire" data-desinscrire="${echapper(x.inscription.id)}">Désinscrire</button>` : ''}
    </div>`).join('');
}
function actualiserMembresDisponibles() {
  const inscrits = new Set(inscriptions.filter(i => i.membre_id != null).map(i => String(i.membre_id)));
  const disponibles = membres.filter(m => m.actif !== false && !inscrits.has(String(m.id)));
  selectionMembre.innerHTML = '<option value="">Choisir un membre…</option>' + disponibles.map(m => `<option value="${echapper(m.id)}">${echapper(m.nom)} ${echapper(m.prenom)}</option>`).join('');
  if (!disponibles.length) messageMembre.textContent = 'Tous les membres actifs sont déjà inscrits.';
  else messageMembre.textContent = '';
  const bouton = formulaireMembre.querySelector('button[type="submit"]');
  bouton.disabled = !disponibles.length || operationEnCours;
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
    supabase.from('inscriptions').select('id,tournoi_id,membre_id,invite_id,inscrit_le').eq('tournoi_id', idTournoi),
    supabase.from('membres').select('id,nom,prenom,actif').order('nom', {ascending:true}),
    supabase.from('invites').select('id,nom,prenom,club_origine').order('nom', {ascending:true})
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
}
async function verifierAvantInscription() {
  if (!admin) throw new Error('Seuls les administrateurs peuvent gérer les inscriptions.');
  if (!droitsOuverts) throw new Error('Les inscriptions sont fermées pour ce statut de tournoi.');
  await chargerDonnees();
  if (!droitsOuverts) throw new Error('Les inscriptions sont fermées pour ce statut de tournoi.');
  if (placesPleines()) throw new Error('Le tournoi est complet : aucune place disponible.');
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
    const { error } = await supabase.from('inscriptions').insert({tournoi_id:idTournoi, membre_id:membreId, invite_id:null});
    if (error) throw error;
    messageMembre.textContent = 'Membre inscrit avec succès.';
    await chargerDonnees();
  } catch (error) { messageMembre.textContent = messageErreur('Inscription impossible.', error); }
  finally { operationEnCours = false; actualiserMembresDisponibles(); }
});
formulaireInvite.addEventListener('submit', async e => {
  e.preventDefault();
  if (operationEnCours) return;
  const nom = document.getElementById('inviteNom').value.trim();
  const prenom = document.getElementById('invitePrenom').value.trim();
  if (!nom || !prenom) { messageInvite.textContent = 'Le nom et le prénom de l’invité sont obligatoires.'; return; }
  operationEnCours = true;
  const bouton = formulaireInvite.querySelector('button[type="submit"]'); bouton.disabled = true;
  messageInvite.textContent = 'Inscription en cours…';
  let nouvelInviteId = null;
  try {
    await verifierAvantInscription();
    const { data:invite, error:erreurInvite } = await supabase.from('invites').insert({
      nom, prenom,
      club_origine:document.getElementById('inviteClub').value.trim() || null,
      telephone:document.getElementById('inviteTelephone').value.trim() || null,
      email:document.getElementById('inviteEmail').value.trim() || null
    }).select('id').single();
    if (erreurInvite) throw erreurInvite;
    nouvelInviteId = invite.id;
    const { error:erreurInscription } = await supabase.from('inscriptions').insert({tournoi_id:idTournoi, membre_id:null, invite_id:nouvelInviteId});
    if (erreurInscription) throw erreurInscription;
    formulaireInvite.reset();
    messageInvite.textContent = 'Invité ajouté et inscrit avec succès.';
    await chargerDonnees();
  } catch (error) {
    if (nouvelInviteId) {
      const { error:erreurNettoyage } = await supabase.from('invites').delete().eq('id', nouvelInviteId);
      if (erreurNettoyage) console.error('Nettoyage de l’invité impossible :', erreurNettoyage);
    }
    messageInvite.textContent = messageErreur('Ajout de l’invité impossible.', error);
  } finally { operationEnCours = false; bouton.disabled = false; }
});
listeInscrits.addEventListener('click', async e => {
  const bouton = e.target.closest('[data-desinscrire]');
  if (!bouton || !admin || !droitsOuverts || operationEnCours) return;
  const inscription = inscriptions.find(i => String(i.id) === bouton.dataset.desinscrire);
  if (!inscription) return;
  const invite = inscription.invite_id != null;
  if (!confirm(invite ? 'Désinscrire cet invité et supprimer également sa fiche ?' : 'Désinscrire ce membre ?')) return;
  operationEnCours = true;
  try {
    await chargerDonnees();
    if (!droitsOuverts) throw new Error('Les désinscriptions sont fermées pour ce statut de tournoi.');
    const { error } = await supabase.from('inscriptions').delete().eq('id', inscription.id);
    if (error) throw error;
    if (invite) {
      const { error:erreurSuppressionInvite} = await supabase.from('invites').delete().eq('id', inscription.invite_id);
      if (erreurSuppressionInvite) throw erreurSuppressionInvite;
    }
    messagePage.textContent = invite ? 'Invité désinscrit et fiche supprimée.' : 'Membre désinscrit.';
    await chargerDonnees();
  } catch (error) { messagePage.textContent = messageErreur('Désinscription impossible.', error); }
  finally { operationEnCours = false; }
});
recherche.addEventListener('input', afficherListe);
async function demarrer() {
  admin = await estAdministrateur();
  await chargerDonnees();
}
demarrer().catch(error => { messagePage.textContent = messageErreur('Erreur de chargement.', error); });
