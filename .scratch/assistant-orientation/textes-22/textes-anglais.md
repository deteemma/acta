# Textes anglais à relire (ticket 22)

Tous les textes ajoutés ou modifiés depuis la version 1.8.0, relevés dans `shared/src/i18n.ts` le 25.12.2026 : 115 textes, chacun avec son anglais.

## Corrections proposées

En anglais, *advice* ne se compte pas : « an advice », « per advice » sont des fautes. Corrections acceptées par la responsable fonctionnelle et appliquées le 25.12.2026 ; la liste ci-dessous montre les textes d'avant.

| Clé | Anglais actuel | Anglais proposé |
|---|---|---|
| `proposal.refusal.proposalNotOffered` | This proposal is no longer in the advice: a new advice has replaced it. | This proposal is no longer in the advice: newer advice has replaced it. |
| `admin.guide.pendingHint` | Pending: neither kept nor dismissed. Those of an advice replaced by a new one no longer count. | Pending: neither kept nor dismissed. Proposals from advice that has since been replaced no longer count. |
| `installationSetting.orientationAttempts` | Attempts per guidance advice | Attempts to prepare guidance advice |
| `admin.orientation.averageTime` | Average time per advice | Average time to produce advice |

# Tous les textes

## `installationSetting`

| Clé | Français | Anglais |
|---|---|---|
| `installationSetting.savedForNextNight` | Réglage enregistré : il s’applique à partir du passage de nuit suivant. Un passage déjà commencé garde l’ancienne valeur. | Setting saved: it applies from the next nightly run. A run already started keeps the previous value. |
| `installationSetting.revertedForNextNight` | Valeur du fichier rétablie : elle s’applique à partir du passage de nuit suivant. | Value from the file restored: it applies from the next nightly run. |
| `installationSetting.orientationNightlyTime` | Heure du passage de nuit | Nightly run time |
| `installationSetting.orientationNightlyTimeHint` | De {min} à {max}, à l’heure du serveur ; {start} au départ. Un seul passage par jour : si celui d’aujourd’hui a déjà eu lieu, la nouvelle heure vaut dès demain ; sinon, une heure déjà passée lance le passage aussitôt. | From {min} to {max}, server time; {start} initially. Only one run per day: if today’s run has already taken place, the new time applies from tomorrow; otherwise, a time already past starts the run at once. |
| `installationSetting.orientationAttempts` | Nombre de tentatives d’un avis d’orientation | Attempts per guidance advice |
| `installationSetting.orientationAttemptsHint` | De {min} à {max} ; {start} au départ. À 0, aucun avis n’est préparé et les avis existants restent affichés. Vaut à partir du passage suivant. | From {min} to {max}; {start} initially. At 0, no advice is prepared and existing advice remains displayed. Applies from the next run. |
| `installationSetting.orientationRetryDelayMinutes` | Délai entre deux tentatives | Delay between attempts |
| `installationSetting.orientationRetryDelayMinutesHint` | De {min} à {max} minutes ; {start} au départ. Vaut à partir du passage suivant. | From {min} to {max} minutes; {start} initially. Applies from the next run. |
| `installationSetting.refusal.nightlyTimeOutOfBounds` | Saisissez une heure entre {min} et {max}, sous la forme HH:MM. | Enter a time between {min} and {max}, in the form HH:MM. |
| `installationSetting.refusal.orientationAttemptsOutOfBounds` | Saisissez un nombre entier de tentatives, entre {min} et {max}. | Enter a whole number of attempts, between {min} and {max}. |
| `installationSetting.refusal.orientationRetryDelayOutOfBounds` | Saisissez un nombre entier de minutes, entre {min} et {max}. | Enter a whole number of minutes, between {min} and {max}. |

## `admin.orientation`

| Clé | Français | Anglais |
|---|---|---|
| `admin.orientation.title` | Avis d’orientation | Guidance advice |
| `admin.orientation.hint` | Jamais par personne ni par initiative. Calculés sur ce qui est conservé : une séance effacée, ou une initiative supprimée, n’y compte plus ; les chiffres peuvent donc baisser. | Never per person or per initiative. Calculated on what is still kept: an erased session, or a deleted initiative, no longer counts; the figures can therefore go down. |
| `admin.orientation.produced` | Avis produits | Advice produced |
| `admin.orientation.failed` | Avis échoués | Advice failed |
| `admin.orientation.failedHint` | toutes leurs tentatives ont échoué | all attempts failed |
| `admin.orientation.averageTime` | Durée moyenne d’un avis | Average time per advice |
| `admin.orientation.averageTimeHint` | avis produits, de la lecture de l’initiative à la fin | advice produced, from reading the initiative to the end |
| `admin.orientation.lastNight` | Dernier passage de nuit | Last nightly run |
| `admin.orientation.lastNight.none` | Aucun passage n’a encore eu lieu. | No run has taken place yet. |
| `admin.orientation.lastNight.start` | Début : {date} | Start: {date} |
| `admin.orientation.lastNight.end` | Fin : {date} | End: {date} |
| `admin.orientation.lastNight.running` | Fin : en cours | End: in progress |
| `admin.orientation.lastNight.treated` | Initiatives traitées : {treated} sur {queued} | Initiatives processed: {treated} of {queued} |
| `admin.orientation.lastNight.waiting` | Avis encore en attente : {waiting} | Advice still pending: {waiting} |

## `admin.guide`

| Clé | Français | Anglais |
|---|---|---|
| `admin.guide.version` | Guide de l’assistant, version {version} | Assistant guide, version {version} |
| `admin.guide.versionUnknown` | Version non connue (aucun tour encore abouti) | Unknown version (no round completed yet) |
| `admin.guide.theme` | Thème | Theme |
| `admin.guide.kind` | Sorte de proposition | Kind of proposal |
| `admin.guide.outcome.retained` | Retenues | Kept |
| `admin.guide.outcome.rejected` | Écartées | Dismissed |
| `admin.guide.outcome.pending` | En attente | Pending |
| `admin.guide.pendingHint` | En attente : ni retenues ni écartées. Celles d’un avis remplacé par un nouveau ne comptent plus. | Pending: neither kept nor dismissed. Those of an advice replaced by a new one no longer count. |
| `admin.guide.noProposal` | Aucune proposition. | No proposals. |

## `admin.questioning`

| Clé | Français | Anglais |
|---|---|---|
| `admin.questioning.title` | Séances de questionnement | Questioning sessions |
| `admin.questioning.none` | Aucune séance. | No sessions. |
| `admin.questioning.open` | Encore ouvertes | Still open |
| `admin.questioning.abandoned` | Abandonnées | Abandoned |
| `admin.questioning.concluded` | Conclues | Concluded |
| `admin.questioning.averageTurns` | Tours en moyenne (séances conclues) | Average rounds (concluded sessions) |
| `admin.questioning.concludedByAuthor` | Conclusions demandées par le BA | Conclusions requested by the BA |
| `admin.questioning.concludedByAssistant` | Conclusions décidées par l’assistant | Conclusions decided by the assistant |

## `assistant`

| Clé | Français | Anglais |
|---|---|---|
| `assistant.usage.questioning_session` | Séance de questionnement | Questioning session |

## `assistantContext`

| Clé | Français | Anglais |
|---|---|---|
| `assistantContext.themes` | Thèmes du Parcours | Journey themes |
| `assistantContext.restByTheme` | Reste de l’initiative, en nombres par thème | Rest of the initiative, in numbers by theme |
| `assistantContext.requirement` | Exigence | Requirement |
| `assistantContext.themeTasks` | Tâches BABOK | BABOK tasks |

## `orientation`

| Clé | Français | Anglais |
|---|---|---|
| `orientation.kicker` | Avis d’orientation de l’assistant | Assistant’s guidance advice |
| `orientation.readLastNight` | Lu cette nuit à {time} | Read last night at {time} |
| `orientation.readOn` | Lu le {date} à {time} | Read on {date} at {time} |
| `orientation.changed` | L’initiative a changé depuis cet avis. | The initiative has changed since this advice. |
| `orientation.nextNight` | Un nouvel avis sera préparé la nuit prochaine. | New advice will be prepared overnight. |
| `orientation.situation` | Où en est l’initiative | Where the initiative stands |
| `orientation.theme` | Le thème sur lequel travailler | The theme to work on |
| `orientation.themeBadge` | Désigné par l’assistant | Picked by the assistant |
| `orientation.toDo` | Ce qui est à faire | What needs doing |
| `orientation.matchesSuggested` | Rejoint l’action suggérée « {title} » ({rule}). | Matches the suggested action “{title}” ({rule}). |
| `orientation.fixedRules` | Actions suggérées (règles fixes) | Suggested actions (fixed rules) |
| `orientation.proposals` | Ce que l’assistant propose | What the assistant proposes |
| `orientation.nature` | Avis produit automatiquement, visible de tous les membres. Il ne modifie rien : c’est vous qui retenez une proposition. | Advice produced automatically, visible to every member. It changes nothing: you are the one who keeps a proposal. |

## `proposal`

| Clé | Français | Anglais |
|---|---|---|
| `proposal.why` | Pourquoi : | Why: |
| `proposal.roles` | Rôles BABOK | BABOK roles |
| `proposal.origin` | À l’origine | Raised by |
| `proposal.retain` | Retenir | Keep |
| `proposal.retained` | Retenue | Kept |
| `proposal.elementDeleted` | élément supprimé | item deleted |
| `proposal.citesPending` | Cite une autre proposition de cet avis : retenez-la d’abord pour que le lien soit prérempli. | Cites another proposal of this advice: keep it first so the link is prefilled. |
| `proposal.proposedByAssistant` | proposé par l’assistant | proposed by the assistant |
| `proposal.formIntro` | Formulaire de création habituel, prérempli par l’assistant. Rien n’est créé tant que vous n’enregistrez pas. | The usual creation form, prefilled by the assistant. Nothing is created until you save. |
| `proposal.refusal.proposalNotOffered` | Cette proposition n’est plus dans l’avis : un nouvel avis l’a remplacé. | This proposal is no longer in the advice: a new advice has replaced it. |
| `proposal.refusal.proposalSessionErased` | Cette séance a été effacée : sa proposition n’est plus disponible. | This session has been erased: its proposal is no longer available. |
| `proposal.refusal.proposalAlreadyRetained` | Cette proposition a déjà été retenue. | This proposal has already been kept. |
| `proposal.refusal.proposalRejected` | Cette proposition a été écartée : revenez sur ce choix pour la retenir. | This proposal has been dismissed: undo this choice to keep it. |
| `proposal.reject` | Écarter | Dismiss |
| `proposal.rejectedByMeToday` | Écartée par vous, aujourd’hui | Dismissed by you, today |
| `proposal.rejectedByMeOn` | Écartée par vous, le {date} | Dismissed by you on {date} |
| `proposal.rejectedBy` | Écartée par {name}, le {date} | Dismissed by {name} on {date} |
| `proposal.undoReject` | Revenir sur ce choix | Undo |

## `questioning`

| Clé | Français | Anglais |
|---|---|---|
| `questioning.start` | Être questionné sur ce thème | Be questioned on this theme |
| `questioning.resume` | Reprendre la séance | Resume the session |
| `questioning.title` | Séance de questionnement | Questioning session |
| `questioning.private` | Séance privée : vous seul la voyez. | Private session: only you can see it. |
| `questioning.round` | Tour {n} sur 5 au plus | Round {n} of 5 at most |
| `questioning.yourAnswer` | Votre réponse (facultative) | Your answer (optional) |
| `questioning.sendAnswers` | Envoyer mes réponses | Send my answers |
| `questioning.concludeNow` | Conclure maintenant | Conclude now |
| `questioning.waiting` | En attente dans la file de l’assistant… (vous pouvez quitter l’écran) | Waiting in the assistant queue… (you may leave this screen) |
| `questioning.noAnswer` | Sans réponse | No answer |
| `questioning.conclusion` | Conclusion | Conclusion |
| `questioning.synthesis` | Synthèse | Summary |
| `questioning.notes` | Notes de séance | Session notes |
| `questioning.notesHint` | Rédigées par l’assistant, gardées pour vos prochaines séances sur cette initiative. Vous seul les voyez. | Written by the assistant, kept for your next sessions on this initiative. Only you can see them. |
| `questioning.eraseNote` | Effacer | Erase |
| `questioning.eraseNoteConfirm` | Effacer définitivement cette note ? L’assistant ne s’en servira plus dans vos prochaines séances. La séance reste. | Permanently erase this note? The assistant will no longer use it in your next sessions. The session remains. |
| `questioning.citesPending` | Cite une autre proposition de cette conclusion : retenez-la d’abord pour que le lien soit prérempli. | Cites another proposal of this conclusion: keep it first so the link is prefilled. |
| `questioning.mySessions` | Mes séances sur ce thème ({n}) | My sessions on this theme ({n}) |
| `questioning.endedOn.concluded` | Séance conclue le {date} | Session concluded on {date} |
| `questioning.endedOn.abandoned` | Séance abandonnée le {date} | Session abandoned on {date} |
| `questioning.openReadOnly` | Séance ouverte, en lecture seule | Open session, read-only |
| `questioning.turnFailed` | Ce tour n’a pas abouti : {reason}. | This round did not complete: {reason}. |
| `questioning.turnCancelled` | Ce tour a été annulé : l’initiative était archivée ou vous n’y étiez plus contributeur. | This round was cancelled: the initiative was archived or you were no longer a contributor. |
| `questioning.resend` | Renvoyer | Send again |
| `questioning.readOnly` | Séance en lecture seule : l’initiative est archivée ou vous n’y êtes plus contributeur. | Read-only session: the initiative is archived or you are no longer a contributor. |
| `questioning.abandoned` | Séance abandonnée, sans conclusion. | Session abandoned, without a conclusion. |
| `questioning.abandon` | Abandonner la séance | Abandon the session |
| `questioning.abandonConfirm` | Abandonner la séance ? Elle restera lisible, sans conclusion. | Abandon the session? It will remain readable, without a conclusion. |
| `questioning.erase` | Effacer la séance | Erase the session |
| `questioning.eraseConfirm` | Effacer définitivement cette séance, ses tours, sa conclusion et sa note ? Les éléments retenus restent. | Permanently erase this session, its rounds, conclusion and note? Kept items remain. |
| `questioning.refusal.notCurrentTurn` | Ce tour a déjà reçu ses réponses, par exemple dans un autre onglet. Rien n’a été envoyé. | This round has already been answered, for example in another tab. Nothing was sent. |

## `proposalKind`

| Clé | Français | Anglais |
|---|---|---|
| `proposalKind.stakeholder` | Partie prenante | Stakeholder |
| `proposalKind.need` | Besoin | Need |
| `proposalKind.requirement` | Exigence | Requirement |
| `proposalKind.question` | Question | Question |
| `proposalKind.risk` | Risque | Risk |
| `proposalKind.action` | Action | Action |
