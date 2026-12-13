const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const sgMail = require('@sendgrid/mail');
const sendGridKey = defineSecret('SENDGRID_API_KEY');

exports.sendCustomerReplyEmail = onDocumentCreated({
  document: 'mailQueue/{mailId}',
  region: 'asia-south1',
  secrets: [sendGridKey]
}, async event => {
  const mail = event.data?.data();
  if (!mail?.to || !mail?.subject || !mail?.text) return;
  sgMail.setApiKey(sendGridKey.value());
  await sgMail.send({
    to: mail.to,
    from: { email: 'whb4912@gmail.com', name: 'Nexify Tech Solutions' },
    subject: mail.subject,
    text: mail.text
  });
  await event.data.ref.update({ deliveryStatus: 'sent' });
});
