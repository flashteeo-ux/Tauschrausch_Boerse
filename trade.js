// Reine Auswahl für einen Textentwurf. Die Einigung erfolgt weiterhin im Chat.
function moreOffers(offers, subject) {
  return offers.filter(offer => offer.owner === subject.owner && offer.id !== subject.id);
}

function tradeChoices(offers, subject, guest, viewer) {
  if (!subject || subject.gift || !guest || guest === subject.owner) return [];
  if (viewer !== guest && viewer !== subject.owner) return [];
  // Beide Seiten wählen aus den Tauschangeboten der anfragenden Person.
  return offers.filter(offer => offer.owner === guest && !offer.gift);
}

function tradeDraft(text, subject, choice, viewer, maxLength) {
  const question = viewer === subject.owner
    ? `Würdest du «${choice.title}» gegen mein Angebot «${subject.title}» tauschen?`
    : `Würdest du «${subject.title}» gegen mein Angebot «${choice.title}» tauschen?`;
  const draft = text.trimEnd();
  if (draft.endsWith(question)) return draft;
  const next = draft ? draft + ' ' + question : question;
  if (next.length > maxLength) {
    throw Error('Kürze zuerst deinen Entwurf. Der Vorschlag passt nicht mehr in die Nachricht.');
  }
  return next;
}
