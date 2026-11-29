import { createApp } from './app.js';
import { port } from './config/env.js';
import { connectFirebase } from './config/firebase.js';

const app = createApp();
app.locals.firebase = connectFirebase();
app.listen(port, () => console.log(`Entriva API listening on port ${port}.`));
