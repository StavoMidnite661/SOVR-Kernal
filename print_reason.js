const { Client } = require('pg');
// Wait, we can't easily query pg-mem from outside. Let's patch the test to log the reason.
