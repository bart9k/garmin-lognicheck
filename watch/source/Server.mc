import Toybox.Application.Properties;
import Toybox.Lang;

// Adresa a klíč serveru z nastavení aplikace v telefonu (resources/settings).
(:background, :glance)
module Server {
    // Bez mezer, bez lomítka na konci. Když chybí začátek, doplní se https://.
    function url() as String {
        var s = clean("serverUrl");
        while (s.length() > 0 && "/".equals(s.substring(s.length() - 1, s.length()))) {
            s = s.substring(0, s.length() - 1) as String;
        }
        return s.length() == 0 || s.find("://") != null ? s : "https://" + s;
    }

    // Kdo zkopíruje i slovo Bearer, tomu se odebere.
    function token() as String {
        var s = clean("serverKey");
        return s.find("Bearer") == 0 ? s.substring(6, s.length()) as String : s;
    }

    function ready() as Boolean {
        return url().length() > 0 && token().length() > 0;
    }

    // Hodnota nastavení bez mezer a konců řádků, které se připletou při vkládání.
    function clean(key as String) as String {
        var v = Properties.getValue(key);
        if (!(v instanceof String)) {
            return "";
        }
        var chars = v.toCharArray();
        var out = "";
        for (var i = 0; i < chars.size(); i++) {
            if (chars[i].toNumber() > 32 && chars[i].toNumber() != 160) {
                out += chars[i];
            }
        }
        return out;
    }
}
