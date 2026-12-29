import Toybox.Communications;
import Toybox.Lang;

// Odešle jednu dávku z fronty a výsledek (HTTP kód, záporný = chyba Garminu) předá dál.
(:background)
class Sender {
    private var _done as Method(code as Number) as Void;
    private var _last as Number = 0;

    function initialize(done as Method(code as Number) as Void) {
        _done = done;
    }

    function send() as Void {
        var q = Queue.pending();
        var batch = [] as Array<Dictionary>;
        for (var i = 0; i < q.size() && i < Queue.BATCH; i++) {
            batch.add({ "id" => q[i]["id"], "at" => q[i]["at"], "text" => q[i]["text"] });
            _last = q[i]["n"] as Number;
        }
        Queue.raise("tried", _last);
        Communications.makeWebRequest(
            Server.url() + "/events",
            { "events" => batch } as Dictionary<Object, Object>,
            {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => {
                    "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                    "Authorization" => "Bearer " + Server.token()
                },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onResponse)
        );
    }

    function onResponse(code as Number, data as Dictionary or String or Null) as Void {
        if (code == 200) {
            Queue.raise("sent", _last);
        }
        _done.invoke(code);
    }
}
