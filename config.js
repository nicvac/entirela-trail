/* EntiRelaTrail configuration.
   firebase: the web configuration of the Firebase project (it is public by design: what protects the data are the
   security rules in firestore.rules). Remove it to use the app without the cloud.
   ownerEmail: the Google account that is always a teacher (it can add the other teachers). */
window.ERT_CONFIG = {
  appName: 'EntiRelaTrail',
  ownerEmail: 'nicola.vacca@gmail.com',
  firebase: {
    apiKey: 'AIzaSyCaOGTR9DE9iDq412zYm_RA8Ov1LFwMj30',
    authDomain: 'entirela-trail.firebaseapp.com',
    projectId: 'entirela-trail',
    storageBucket: 'entirela-trail.firebasestorage.app',
    messagingSenderId: '877949768308',
    appId: '1:877949768308:web:31109cd00b14fb797bb721'
  }
};
