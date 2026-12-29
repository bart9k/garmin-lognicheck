import Toybox.Application;
import Toybox.Communications;
import Toybox.Lang;

// Stáhne seznam položek, pokud je na serveru jiná verze. Při jakékoli chybě zůstává dosavadní.
(:background)
class ListFetcher {
    private var _done as Method(code as Number) as Void;

    function initialize(done as Method(code as Number) as Void) {
        _done = done;
    }

    function fetch() as Void {
        Communications.makeWebRequest(
            Server.url() + "/list",
            { "since" => Items.version(), "lang" => Application.loadResource($.Rez.Strings.Lang) } as Dictionary<Object, Object>,
            {
                :method => Communications.HTTP_REQUEST_METHOD_GET,
                :headers => { "Authorization" => "Bearer " + Server.token() },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onResponse)
        );
    }

    function onResponse(code as Number, data as Dictionary or String or Null) as Void {
        if (code == 200) {
            Items.store(data);
        }
        _done.invoke(code);
    }
}
