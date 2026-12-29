import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Time.Gregorian;

// Fronta záznamů v paměti hodinek. Záznam zmizí až po potvrzení serverem.
//
// Frontu zapisuje jen otevřená aplikace. Odesílání na pozadí běží zvlášť, proto si jen
// poznamená nejvyšší potvrzené číslo ("sent"). Kdyby frontu přepisovalo také, mohl by se
// ztratit záznam přidaný ve stejnou chvíli.
//   sent  : nejvyšší číslo záznamu potvrzené serverem
//   tried : nejvyšší číslo, které se už zkoušelo odeslat (server ho může mít i bez odpovědi)
(:background)
module Queue {
    const KEY = "queue";
    const BATCH = 10;
    const MAX = 100;

    function number(key as String) as Number {
        var v = Storage.getValue(key);
        return v instanceof Number ? v : 0;
    }

    function raise(key as String, n as Number) as Void {
        if (n > number(key)) {
            Storage.setValue(key, n);
        }
    }

    // Záznamy, které server ještě nepotvrdil.
    function pending() as Array<Dictionary> {
        var q = Storage.getValue(KEY);
        var rest = [] as Array<Dictionary>;
        if (q instanceof Array) {
            var sent = number("sent");
            for (var i = 0; i < q.size(); i++) {
                var e = q[i] as Dictionary;
                if ((e["n"] as Number) > sent) {
                    rest.add(e);
                }
            }
        }
        return rest;
    }

    function isFull() as Boolean {
        return pending().size() >= MAX;
    }

    // Vrací číslo nového záznamu.
    function add(text as String) as Number {
        var n = number("counter") + 1;
        Storage.setValue("counter", n);

        var now = Time.now();
        var t = Gregorian.info(now, Time.FORMAT_SHORT);
        var at = Lang.format("$1$-$2$-$3$ $4$:$5$", [
            t.year, (t.month as Number).format("%02d"), t.day.format("%02d"),
            t.hour.format("%02d"), t.min.format("%02d")
        ]);
        var q = pending();
        q.add({ "n" => n, "id" => "c-" + now.value() + "-" + n, "at" => at, "text" => text });
        Storage.setValue(KEY, q as Array<Storage.ValueType>);
        return n;
    }

    // Odebere záznam, který se ještě nezkoušel odeslat. Jinak vrací false.
    function cancel(n as Number) as Boolean {
        if (n <= number("tried")) {
            return false;
        }
        var q = pending();
        var rest = [] as Array<Dictionary>;
        for (var i = 0; i < q.size(); i++) {
            if ((q[i]["n"] as Number) != n) {
                rest.add(q[i]);
            }
        }
        Storage.setValue(KEY, rest as Array<Storage.ValueType>);
        return rest.size() < q.size();
    }
}
