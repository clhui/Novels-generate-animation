const http = require('http');

const options = {
  hostname: '127.0.0.1',
  port: 3002,
  path: '/api/workflows/miak2rjhyrnk9zu88tn',
  method: 'GET'
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('Response:', data);
  });
});

req.on('error', (e) => {
  console.error(`Error: ${e.message}`);
});

req.end();
