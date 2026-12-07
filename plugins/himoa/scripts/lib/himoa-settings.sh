# shellcheck shell=bash
#
# Read-only reading of a project's .claude/settings.json, shared by
# himoa-install-settings and himoa-doctor.
#
# WHY SHARED, AND WHY ONLY THIS
# -----------------------------
# The installer and the doctor each kept their own reading of the same three
# keys, and they drifted: the doctor counted any `source` as declared and only
# `true` as enabled, while the installer reported a version list as enabled.
# What a value MEANS is now classified here once. What each script DOES about a
# class stays in that script, and nothing in this file writes anything — the
# doctor sources it and stays read-only.
#
# The types the host reads, and where each is from:
#   enabledPlugins[<id>]  true, false, or a list of version-constraint strings —
#                         Claude Code 2.1.303's own message for an invalid
#                         entry. What each MEANS is Claude Code 2.1.334's
#                         settings schema: "Only true turns on a marketplace
#                         plugin: a list of versions is accepted but leaves it
#                         off." false is an explicit disable.
#   env.<key>             a string — the host's own validation tip
#   the marketplace entry an object with an object `source` and an optional
#                         boolean `autoUpdate` — the SchemaStore settings
#                         schema, consistent with the host's own description
# `"false"` as a string was once reported as enabled and kept: a value of any
# other type is one the host does not read as intended.
#
# Requires jq. Bash 3.2 compatible.

# Prints nothing when <file> holds exactly one JSON value that is an object.
# Otherwise prints one line: `empty`, `multiple`, `not-object`, or
# `malformed: <parser message>`. Slurping is what catches `{} {}`: a plain
# `jq .` accepts a stream of documents, and a merge of one would write two.
himoa_settings_document_problem() {
  local result
  if ! result=$(jq -r -s '
      if length == 0 then "empty"
      elif length > 1 then "multiple"
      elif (.[0] | type) != "object" then "not-object"
      else "" end' "$1" 2>&1); then
    printf 'malformed: %s\n' "$(printf '%s' "$result" | head -1)"
    return 0
  fi
  [ -n "$result" ] && printf '%s\n' "$result"
  return 0
}

# Reads one settings object on stdin and prints one compact JSON line:
#   problem      null, or a sentence naming a value the host would not read
#                as intended (the first one found)
#   marketplace  absent | matches | differs
#   source       the declared source as JSON text, or null
#   plugin       absent | enabled | disabled | versions
#   auto_update  true | false | null
#   env          the string value of the env key, or null
# Args: marketplace name, plugin id, env key, the framework's source (JSON).
#
# null is absent, as it always was — except for the env key, whose merge tests
# key presence, so an explicit null there is a problem rather than an absence.
himoa_settings_classify() {
  jq -c --arg marketplace "$1" --arg id "$2" --arg key "$3" --argjson declared "$4" '
    . as $root
    | (first("extraKnownMarketplaces", "enabledPlugins", "env"
             | . as $k | select(($root | has($k)) and ($root[$k] | type) != "object")) // null) as $owner_problem
    | if $owner_problem != null then
        {problem: "It has a `\($owner_problem)` that is not an object; Claude Code reads it as a map, so whatever is there configures nothing."}
      else
        (.extraKnownMarketplaces[$marketplace]) as $m
        | (.enabledPlugins[$id]) as $p
        | (.env[$key]) as $e
        | {problem:
            (if $m != null and ($m | type) != "object" then
               "extraKnownMarketplaces.\($marketplace) is \($m | tojson); it must be an object with a \"source\"."
             elif $m != null and ($m.source | type) != "object" then
               "extraKnownMarketplaces.\($marketplace).source is \($m.source | tojson); it must be an object such as {\"source\": \"github\", \"repo\": \"...\"}."
             elif $m != null and ($m | has("autoUpdate")) and ($m.autoUpdate | type) != "boolean" then
               "extraKnownMarketplaces.\($marketplace).autoUpdate is \($m.autoUpdate | tojson); it must be true or false, unquoted."
             elif $p != null and ($p | type) != "boolean"
                  and (($p | type) != "array" or any($p[]; type != "string")) then
               "enabledPlugins[\"\($id)\"] is \($p | tojson); it must be true or false, unquoted, or a list of version-constraint strings."
             elif $e == null and ((.env // {}) | has($key)) then
               "env.\($key) is null; set it to a string such as \"1\" or \"0\", or remove the key."
             elif $e != null and ($e | type) != "string" then
               "env.\($key) is \($e | tojson); environment values must be strings, such as \"1\" or \"0\"."
             else null end),
           marketplace:
            (if $m == null then "absent" elif ($m | type) == "object" and $m.source == $declared then "matches" else "differs" end),
           source: (if ($m | type) == "object" then ($m.source | tojson) else null end),
           plugin:
            (if $p == null then "absent" elif $p == true then "enabled"
             elif $p == false then "disabled" else "versions" end),
           auto_update: (if ($m | type) == "object" then $m.autoUpdate else null end),
           env: (if ($e | type) == "string" then $e else null end)}
      end'
}
