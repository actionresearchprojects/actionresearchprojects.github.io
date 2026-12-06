/* Where each results page gets its data: the same Apps Script web apps the
   survey and tank forms post to (see survey/index.html and tanks/index.html).
   Responses are only returned for the results code. */
window.ARC_RESULTS_ENDPOINTS = {
  comfort: 'https://script.google.com/macros/s/AKfycbwQJ7ufGwegmo8T1IAUyrFXsLKnvso6710K89jqZHL5BsQAIize1rGUuTpu2ZQ6DVlH/exec',
  tanks:   'https://script.google.com/macros/s/AKfycbzzMm4tWAZNFPLXEJFg6ajg4YIx8kkJF2ggEVZbTOUsLVkS9sNItlQuKQmmShmFAAsrag/exec'
};
