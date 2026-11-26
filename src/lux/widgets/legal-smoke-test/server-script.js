// TEMPORARY smoke test for the Legal Lux UI. Runs on the ServiceNow server.
// A: read (who am I, server time, how many Legal Requests I can see)
// B: try to create an NDA with no draft (L-02 rule should block it; nothing is saved)
// C: add one work note to test record LGL0001047
var TABLE = 'x_2324809_legal_request';

export default function server(data, _options, input) {
  var action = (input && input.action) || 'read';

  // A. Read: always returned
  data.user = gs.getUserName();
  data.serverTime = new GlideDateTime().getDisplayValue();
  var count = new GlideAggregate(TABLE);
  count.addAggregate('COUNT');
  count.query();
  data.requestCount = count.next() ? parseInt(count.getAggregate('COUNT'), 10) : 0;

  if (action === 'createNda') {
    // B. Try to create an NDA with no draft attached
    try {
      var req = new GlideRecordSecure(TABLE);
      req.initialize();
      req.setValue('request_type', 'nda');
      req.setValue('jurisdiction', 'local');
      req.setValue('confidentiality', 'normal');
      req.setValue('short_description', 'Lux smoke test (should be blocked)');
      var newId = req.insert();
      data.createSysId = newId || '';
      data.createNumber = newId ? req.getValue('number') : '';
      data.createAborted = req.isActionAborted ? req.isActionAborted() : 'unknown';
    } catch (e) {
      data.createError = String(e && e.message ? e.message : e);
    }
  }

  if (action === 'addWorkNote') {
    // C. Add one work note to an existing test record
    try {
      var rec = new GlideRecordSecure(TABLE);
      if (rec.get('number', 'LGL0001047')) {
        rec.work_notes = 'Lux smoke test: work note written from the Lux UI (safe to ignore).';
        data.noteResult = rec.update() ? 'updated' : 'update returned empty';
      } else {
        data.noteResult = 'LGL0001047 not found or not readable';
      }
    } catch (e2) {
      data.noteError = String(e2 && e2.message ? e2.message : e2);
    }
  }
}
