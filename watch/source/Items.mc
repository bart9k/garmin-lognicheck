import Toybox.Application.Storage;
import Toybox.Lang;

// Seznam položek jako data. Obrazovky ho jen vykreslují.
//   task  : goal = kolikrát denně
//   scale : min, max, start = nabídnutá hodnota
//   note  : prefix = začátek zápisu (může být prázdný), texts = připravené texty
// Platí poslední seznam stažený ze serveru.
(:background, :glance)
module Items {
    const KEY = "list";
    var _cache as Array<Dictionary>?;

    // Prázdný seznam = ze serveru se ještě nic nestáhlo.
    function all() as Array<Dictionary> {
        var items = _cache;
        if (items == null) {
            var saved = Storage.getValue(KEY);
            items = saved instanceof Dictionary && valid(saved["items"]) ? saved["items"] as Array<Dictionary> : [] as Array<Dictionary>;
            _cache = items;
        }
        return items;
    }

    // Verze uloženého seznamu. -1 = žádný, nebo je z jiného serveru a musí se stáhnout celý.
    function version() as Number {
        var saved = Storage.getValue(KEY);
        return saved instanceof Dictionary && saved["version"] instanceof Number && Server.url().equals(saved["url"])
            ? saved["version"] as Number : -1;
    }

    // Zapomene načtený seznam, příště se přečte znovu z paměti.
    function reload() as Void {
        _cache = null;
    }

    // Uloží odpověď serveru. Neplatná nic nezmění.
    function store(data as Object?) as Boolean {
        if (!(data instanceof Dictionary) || !(data["version"] instanceof Number) || !valid(data["items"])) {
            return false;
        }
        Storage.setValue(KEY, { "version" => data["version"], "items" => data["items"], "url" => Server.url() } as Dictionary<Storage.KeyType, Storage.ValueType>);
        reload();
        return true;
    }

    function valid(items as Object?) as Boolean {
        if (!(items instanceof Array) || items.size() == 0 || items.size() > 20) {
            return false;
        }
        for (var i = 0; i < items.size(); i++) {
            if (!validItem(items[i])) {
                return false;
            }
        }
        return true;
    }

    function validItem(e as Object?) as Boolean {
        if (!(e instanceof Dictionary) || !(e["id"] instanceof String) || !(e["name"] instanceof String)) {
            return false;
        }
        if ("task".equals(e["type"])) {
            return e["goal"] instanceof Number && (e["goal"] as Number) >= 1;
        }
        if ("scale".equals(e["type"])) {
            return e["min"] instanceof Number && e["max"] instanceof Number && e["start"] instanceof Number
                && (e["min"] as Number) < (e["max"] as Number) && (e["max"] as Number) - (e["min"] as Number) <= 10
                && (e["start"] as Number) >= (e["min"] as Number) && (e["start"] as Number) <= (e["max"] as Number);
        }
        if ("note".equals(e["type"]) && e["prefix"] instanceof String && e["texts"] instanceof Array) {
            var texts = e["texts"] as Array;
            for (var i = 0; i < texts.size(); i++) {
                if (!(texts[i] instanceof String)) {
                    return false;
                }
            }
            return texts.size() > 0;
        }
        return false;
    }

    function find(id as String) as Dictionary? {
        var items = all();
        for (var i = 0; i < items.size(); i++) {
            if (id.equals(items[i]["id"])) {
                return items[i];
            }
        }
        return null;
    }
}
