"""Optional 环节产出 (stage outputs) exporter for dsh-project-workbench-plus.

Reads (all optional, read-only):
  <DSH_HOME>/storages/project-workbench/outputs.v1.json   stage config / links / match rules
  <DSH_HOME>/storages/project-workbench/state.v1.json     projectId / code / name of every project
  <DSH_HOME>/storages/project-workbench/ledger.json       optional delivery ledger context
Prints one JSON document to stdout for lib/hub.js.

outputs.v1.json (minimal schema):
{
  "version": 1,
  "projects": [
    {
      "projectId": "prj-...",          # or "code": "PRJ-001" / "name" to match a workbench project
      "match": "term1 term2",          # whitespace-separated OR terms; "a+b" = AND inside a term
      "auto": true,
      "ignored": ["file-or-title"],
      "scanDirs": ["D:/docs"],         # extra non-recursive directories to scan
      "stages": [
        {
          "name": "需求与设计",
          "status": "进行中",
          "note": "这个环节在等什么",
          "keywords": "需求 设计",       # whitespace-separated OR terms ("a+b" = AND)
          "links": ["C:/docs/spec.pdf", "@family-name"],   # absolute paths or @ledger-family
          "versions": {}
        }
      ]
    }
  ]
}

It is read-only: auto-discovered links are applied to an in-memory copy only and
recomputed on every call. File contents are never modified or archived here.
"""
import json
import os
import re
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent


def dsh_home():
    """Resolve DSH_HOME without assuming the plugin sits inside a workspace."""
    env = os.environ.get("DSH_HOME")
    if env:
        return Path(env).resolve()
    for cand in (HERE, *HERE.parents):
        try:
            if (cand / "storages" / "project-workbench").is_dir():
                return cand
            if cand.name == ".dsh":
                return cand
            if (cand / "storages").is_dir() and (cand / "profiles").is_dir():
                return cand
            if (cand / ".dsh" / "storages" / "project-workbench").is_dir():
                return cand / ".dsh"
        except OSError:
            continue
    return Path.home() / ".dsh"


STORE = Path(os.environ.get("WORKBENCH_STORE") or (dsh_home() / "storages" / "project-workbench"))
OUTPUTS_DB = Path(os.environ.get("WORKBENCH_OUTPUTS_DB") or (STORE / "outputs.v1.json"))
STATE_DB = Path(os.environ.get("WORKBENCH_STATE_DB") or (STORE / "state.v1.json"))


def resolve_ledger_path():
    """Resolve the optional delivery ledger without breaking existing workspaces.

    The first fork kept its ledger in the workspace root as ``AI产出交付台账.json``.
    New installs may place ``ledger.json`` in the workbench store or point
    ``WORKBENCH_LEDGER`` at another file. When neither is present, fall back to
    the workspace-root file so legacy ``@family`` stage links keep resolving.
    """
    explicit = os.environ.get("WORKBENCH_LEDGER")
    if explicit:
        return Path(explicit)
    store_ledger = STORE / "ledger.json"
    if store_ledger.is_file():
        return store_ledger
    home = dsh_home()
    if home.name.lower() == ".dsh":
        workspace_ledger = home.parent / "AI产出交付台账.json"
        if workspace_ledger.is_file():
            return workspace_ledger
    return store_ledger


LEDGER = resolve_ledger_path()
DL = Path(os.environ.get("WORKBENCH_DOWNLOADS_DIR") or (Path.home() / "Downloads"))

TYPES = set(".pdf .docx .xlsx .pptx .doc .xls .ppt .md .tex .zip .epub .mobi .txt .csv .png .jpg .jpeg .json .ris .bib .html .htm .tsv .svg .webp .tif .tiff .rtf .mp4 .mov .webm .mkv .avi .m4v .gif .mp3 .wav .m4a .srt .vtt .fa .fasta .fna .faa .pdb .cif .pdbqt .sdf .mol .mol2 .fastq .fq .sam .bam .vcf .gff .gff3 .gtf .bed .gb .gbk .parquet .gz .tar .7z .rar .pkl .pickle .npy .npz .h5 .hdf5 .rds .rdata .py .js .mjs .cjs .ts .tsx .jsx .r .sh .ps1 .bat .cmd .sql .ipynb .yaml .yml .toml .ini .cfg .xml .java .c .cc .cpp .h .hpp .go .rs .rb .php .css .scss .less .vue .svelte .drawio .mmd .log .out .err".split())

# Kept empty by default: projects can define per-stage `keywords` in outputs.v1.json.
DEFAULTS = {}

groups = {}
context = {}
DIR_CACHE = {}


def list_dir(path):
    """Cache directory listings for the duration of one export (read-only)."""
    key = str(path)
    cached = DIR_CACHE.get(key)
    if cached is not None:
        return cached
    try:
        entries = list(path.iterdir())
    except OSError:
        entries = []
    DIR_CACHE[key] = entries
    return entries


def note_path(raw_path):
    try:
        return str(Path(str(raw_path)).resolve()).lower()
    except Exception:
        return str(raw_path).lower()


def item_identity_keys(name="", paths=None):
    """Keys used to match a pending/staged item against project ignore rules."""
    keys = set()
    if name:
        text = str(name).strip()
        if text:
            keys.add(text.casefold())
            keys.add(text.lstrip("@").casefold())
    for raw in paths or []:
        value = str(raw or "").strip()
        if not value:
            continue
        keys.add(value.casefold())
        keys.add(value.replace("\\", "/").casefold())
        keys.add(note_path(value))
        if value.startswith("@"):
            keys.add(value[1:].casefold())
        else:
            try:
                keys.add(family(Path(value))[0].casefold())
            except Exception:
                pass
    return keys


def family(path):
    m = re.fullmatch(r"(.+?)[_ -]?[vV](\d+(?:\.\d+)*)(?:_\d{8})?", path.stem)
    if m:
        return m.group(1), m.group(2)
    m = re.fullmatch(r"(.+?)[_ -]?[vV](\d+(?:\.\d+)*[a-zA-Z])(?:_\d{8})?", path.stem)
    if m:
        return m.group(1), m.group(2).lower()
    m = re.fullmatch(r"(.+?)[_ -]?第(\d+)版", path.stem)
    if m:
        return m.group(1), m.group(2)
    return path.stem, ""


def number(v):
    v = (v or "").strip().lower()
    if not v:
        return ()
    m = re.fullmatch(r"(\d+(?:\.\d+)*)([a-z]?)", v)
    if not m:
        return ()
    parts = [int(x) for x in m.group(1).split(".")]
    if m.group(2):
        parts.append((ord(m.group(2)) - 96) / 1000.0)
    return tuple(parts)


def catalog():
    """Group optional delivery-ledger outputs by document family for '@family' links."""
    context.clear()
    result = {}
    try:
        records = json.loads(LEDGER.read_text("utf-8-sig")).get("records", [])
    except Exception:
        records = []
    for r in records:
        f = Path(str(r.get("output_path") or ""))
        if f.suffix.lower() in TYPES:
            key = "@" + family(f)[0]
            result.setdefault(key, []).append((f, r.get("src_paths") or []))
            context.setdefault(key, set()).add(str(r.get("workspace", "")) + " " + str(r.get("task", "")))
    return result


def rules(p):
    return p.get("match") or p.get("name", "")


def matches(text, rule):
    if isinstance(rule, (list, tuple)):
        rule = " ".join(str(item) for item in rule)
    return any(
        parts and all(w in text.casefold() for w in parts)
        for term in str(rule or "").casefold().split()
        if (parts := list(filter(None, term.split("+"))))
    )


def scan_dirs(p, links):
    dirs = set()
    env = os.environ.get("WORKBENCH_SCAN_DIRS")
    if env:
        for part in env.split(os.pathsep):
            if part.strip():
                try:
                    d = Path(part.strip()).expanduser()
                    if d.is_dir():
                        dirs.add(d.resolve())
                except OSError:
                    pass
    for item in p.get("scanDirs", []) or []:
        try:
            d = Path(str(item)).expanduser()
            if d.is_dir():
                dirs.add(d.resolve())
        except OSError:
            pass
    for k in links:
        if str(k).startswith("@"):
            continue
        try:
            f = Path(str(k)).expanduser()
            if f.is_dir():
                dirs.add(f.resolve())
            elif f.is_file():
                dirs.add(f.resolve().parent)
        except OSError:
            pass
    try:
        if DL.is_dir():
            dirs.add(DL.resolve())
    except OSError:
        pass
    return sorted(dirs)


def discover(p, apply=False):
    """Find matching outputs for one project; auto-assigned links stay in memory."""
    stages = p.get("stages")
    if not isinstance(stages, list):
        stages = []
    ignored = set(p.get("ignored", []))
    links = {k for s in stages for k in (s.get("links", []) or [])}
    linked = {family(Path(str(k)).expanduser())[0] for k in links if not str(k).startswith("@")}
    seen = set()
    pending = []
    dirs = scan_dirs(p, links)

    def consider(key, title, indirect=False):
        if key in links or key in ignored or title in ignored or not (indirect or matches(title, rules(p))):
            return
        hits = [
            i for i, s in enumerate(stages)
            if matches(title, s.get("keywords") or DEFAULTS.get(s.get("name", ""), s.get("name", "")))
        ]
        if len(hits) == 1 and p.get("auto", True) and apply and not indirect:
            stage = stages[hits[0]]
            if not isinstance(stage.get("links"), list):
                stage["links"] = []
            stage["links"].append(key)
            p.setdefault("added", []).append(key)
            links.add(key)
        else:
            pending.append(dict(key=key, title=title, hits=hits, indirect=indirect))

    for key, versions in groups.items():
        title = key[1:]
        indirect = not matches(title, rules(p))
        if indirect and (key in links or not any(matches(c, rules(p)) for c in context.get(key, ()))):
            continue
        valid = [f for f, _ in versions if not str(f).startswith("\\") and f.is_file()]
        if valid:
            seen.update(f.name for f in valid)
            if title not in linked:
                consider(key, title, indirect)
    for folder in dirs:
        try:
            for f in list_dir(folder):
                if f.name.startswith(("~", ".")) or f.name in seen or f.suffix.lower() not in TYPES:
                    continue
                title, v = family(f)
                if v and (title in linked or "@" + title in links):
                    continue
                if matches(f.stem, rules(p)) and f.is_file():
                    consider(str(f), family(f)[0])
        except OSError:
            continue
    return pending


def file_entry(p):
    try:
        st = p.stat()
    except Exception:
        return None
    suffix = p.suffix.lower()
    return {
        "name": p.name,
        "path": str(p),
        "type": suffix[1:].upper() if suffix else "目录",
        "version": family(p)[1],
        "date": time.strftime("%Y-%m-%d", time.localtime(st.st_mtime)),
        "source": False,
    }


def track(stage, item):
    """Read-only subset of the stage version history."""
    book = stage.get("versions", {}) or {}
    history = book.get(item["name"], []) or []
    latest = max((number(r.get("version")) for r in history), default=())
    previous = next((r.get("version", "") for r in reversed(history) if number(r.get("version")) == latest), "")
    live = [f for f in item["files"] if not f.get("source") and f.get("type") != "目录"]
    unread = 0
    for r in reversed(history):
        original = str(r.get("original", ""))
        if Path(original).suffix.lower() not in TYPES:
            continue
        if r.get("unread"):
            unread += 1
    item.update(
        warnings=[],
        unread=unread,
        highest=previous,
        missingLatest=bool(history and (not live or number(live[0].get("version")) < latest)),
    )


def expand(s):
    grouped = {}

    def add(key, f, source=False):
        if not f.is_absolute() or str(f).startswith("\\\\") or not f.exists():
            return
        folder = f.is_dir()
        if not folder and f.suffix.lower() not in TYPES:
            return
        name, v = family(f)
        g = grouped.setdefault(key, {})
        if str(f) not in g or not source:
            g[str(f)] = dict(
                path=str(f),
                version=v,
                source=source,
                type="目录" if folder else f.suffix[1:].upper(),
                date=time.strftime("%Y-%m-%d", time.localtime(f.stat().st_mtime)),
            )

    def siblings(path, name):
        found = []
        try:
            for f in list_dir(path.parent):
                if f.suffix.lower() in TYPES and not f.name.startswith(("~", ".")):
                    title, v = family(f)
                    if title == name and v:
                        found.append(f)
        except OSError:
            pass
        return found

    for k in s.get("links", []) or []:
        key_str = str(k)
        name = key_str[1:] if key_str.startswith("@") else family(Path(key_str).expanduser())[0]
        grouped.setdefault(name, {})
        found = list(groups.get("@" + name, []))
        if not key_str.startswith("@"):
            manual = Path(key_str).expanduser()
            if manual.is_dir():
                add(name, manual)
                continue
            found.append((manual, []))
        for f, src in found:
            add(name, f)
            if f.is_absolute() and not str(f).startswith("\\\\") and f.exists():
                for other in siblings(f, name):
                    if other.is_file() and not other.is_symlink():
                        add(name, other)
            if f.exists():
                for path in src:
                    try:
                        add(name, Path(path).expanduser(), True)
                    except Exception:
                        pass

    def order(x):
        n = number(x["version"])
        return (x["source"], tuple(-v for v in n) if n else (0,),
                x["type"] != "PDF", x["type"] in ["ZIP", "MD", "TEX"])

    items = [dict(name=n, files=sorted(fs.values(), key=order)) for n, fs in grouped.items()]
    for item in items:
        track(s, item)
    out = dict({k: v for k, v in s.items() if k != "versions"}, items=items)
    out.setdefault("unread", sum(int(i.get("unread") or 0) for i in items))
    return out


def pending_item(entry):
    key = entry.get("key", "")
    title = entry.get("title", "") or (key[1:] if key.startswith("@") else Path(key).stem)
    if key.startswith("@"):
        paths = [f for f, _ in groups.get(key, [])]
    else:
        paths = [Path(str(key)).expanduser()]
    found = set()
    for f in paths:
        try:
            if not f.is_file():
                continue
            fam = family(f)[0]
            for other in list_dir(f.parent):
                if other.is_file() and other.suffix.lower() in TYPES and family(other)[0] == fam:
                    found.add(other.resolve())
            found.add(f.resolve())
        except OSError:
            continue

    def vkey(p):
        n = number(family(p)[1])
        return (tuple(-x for x in n) if n else (0,), p.suffix.lower() != ".pdf", p.name)

    files = [e for e in (file_entry(p) for p in sorted(found, key=vkey)) if e]
    return {"name": title, "unread": 0, "missingLatest": False, "highest": "", "warnings": [], "files": files, "pending": True}


def snapshot_project(entry):
    stages = []
    raw_classifications = entry.get("classifications")
    classifications = raw_classifications if isinstance(raw_classifications, dict) else {}

    def classification_for(files):
        for f in files:
            raw_path = str(f.get("path", "") or "")
            for key in (raw_path, raw_path.replace("\\", "/").lower()):
                meta = classifications.get(key)
                if isinstance(meta, dict):
                    return {
                        "stage": meta.get("stage", "") or "",
                        "confidence": meta.get("confidence", 0) or 0,
                        "artifactKind": meta.get("artifactKind", "") or "",
                        "status": meta.get("status", "") or "",
                        "source": meta.get("source", "") or "",
                        "candidates": meta.get("candidates", []) or [],
                    }
        return None

    for st in entry.get("stages", []) or []:
        if not isinstance(st, dict):
            continue
        items = []
        for it in expand(st).get("items", []):
            files = []
            seen_files = set()
            for f in it.get("files", []):
                raw_path = f.get("path", "")
                try:
                    key = str(Path(raw_path).resolve()).lower()
                except Exception:
                    key = str(raw_path).lower()
                if not key or key in seen_files:
                    continue
                seen_files.add(key)
                files.append({
                    "name": Path(raw_path).name,
                    "path": raw_path,
                    "type": f.get("type", ""),
                    "version": f.get("version", "") or "",
                    "date": f.get("date", "") or "",
                    "source": bool(f.get("source")),
                })
            items.append({
                "name": it.get("name", ""),
                "unread": int(it.get("unread") or 0),
                "missingLatest": bool(it.get("missingLatest")),
                "highest": it.get("highest", "") or "",
                "warnings": it.get("warnings", []) or [],
                "files": files,
                "classification": classification_for(files),
            })
        stages.append({
            "key": str(st.get("name", "") or ""),
            "name": st.get("name", ""),
            "status": st.get("status", "") or "待梳理",
            "note": st.get("note", "") or "",
            "branches": st.get("branches", []) or [],
            "unread": sum(int(i.get("unread") or 0) for i in items),
            "items": items,
        })
    try:
        pending = [pending_item(x) for x in discover(entry, apply=False)]
    except Exception:
        pending = []
    pending = [item for item in pending if item["files"]]
    return {"name": entry.get("name", ""), "stages": stages, "pending": pending}


def load_json(path, fallback):
    try:
        return json.loads(Path(path).read_text("utf-8"))
    except Exception:
        return fallback


def build():
    global groups, context
    DIR_CACHE.clear()
    outputs = load_json(OUTPUTS_DB, {"projects": []})
    state = load_json(STATE_DB, {"projects": []})
    configs = outputs.get("projects", []) if isinstance(outputs, dict) else []
    if not isinstance(configs, list):
        configs = []
    workbench_projects = state.get("projects", []) if isinstance(state, dict) else []
    if not isinstance(workbench_projects, list):
        workbench_projects = []
    groups = catalog()

    by_id = {}
    by_code = {}
    by_name = {}
    for c in configs:
        if not isinstance(c, dict):
            continue
        if c.get("projectId"):
            by_id[str(c["projectId"])] = c
        if c.get("code"):
            by_code[str(c["code"]).upper()] = c
        if c.get("name"):
            by_name[str(c["name"])] = c

    chosen = []
    for wp in workbench_projects:
        if not isinstance(wp, dict):
            continue
        wp_code = str(wp.get("code", "")).upper()
        c = by_id.get(str(wp.get("id", ""))) or (by_code.get(wp_code) if wp_code else None) or by_name.get(str(wp.get("name", "")))
        if isinstance(c, dict):
            # Project-designated folders live in state.v1.json; merge them into an
            # in-memory copy so the read-only exporter sees them without rewriting
            # user-owned outputs configuration.
            merged = dict(c)
            dirs = []
            seen = set()
            for source in (c.get("scanDirs") or [], wp.get("scanDirs") or []):
                if not isinstance(source, list):
                    continue
                for item in source:
                    if isinstance(item, str) and item.strip() and item not in seen:
                        seen.add(item)
                        dirs.append(item)
            if dirs:
                merged["scanDirs"] = dirs
            c = merged
        chosen.append((wp, c))

    out = []
    for wp, entry in chosen:
        if not isinstance(entry, dict):
            entry = {"stages": []}
        if not isinstance(entry.get("stages"), list):
            entry["stages"] = []
        assignments = {}
        raw_assignments = wp.get("outputAssignments")
        if isinstance(raw_assignments, dict):
            for key, value in raw_assignments.items():
                stage_name = value.get("stage") if isinstance(value, dict) else value
                if isinstance(stage_name, str) and stage_name.strip():
                    assignments[str(key).casefold()] = stage_name.strip()
        ignored_keys = set()
        raw_ignored = wp.get("ignoredOutputs")
        if isinstance(raw_ignored, dict):
            for key in raw_ignored.keys():
                if str(key).strip():
                    ignored_keys.add(str(key).strip().casefold())
        elif isinstance(raw_ignored, list):
            for item in raw_ignored:
                if isinstance(item, str) and item.strip():
                    ignored_keys.add(item.strip().casefold())
                elif isinstance(item, dict):
                    ignored_keys.update(item_identity_keys(item.get("title", ""), [item.get("path", "")]))
        def drop_ignored_links():
            if not ignored_keys:
                return
            for stage in entry.get("stages", []):
                if not isinstance(stage, dict) or not isinstance(stage.get("links"), list):
                    continue
                stage["links"] = [
                    link for link in stage["links"]
                    if not (item_identity_keys("", [link]) & ignored_keys)
                ]
        drop_ignored_links()
        try:
            discover(entry, apply=True)
        except Exception:
            pass
        drop_ignored_links()
        # Folder-scan discoveries for manually curated entries live in state
        # (outputs.v1.json is never rewritten). Auto-file a file into its stage
        # in memory when exactly one stage keyword matches and auto filing is
        # enabled; ambiguous files remain in the visible pending list.
        folder_pending = []
        folder_files = wp.get("folderFiles")
        if isinstance(folder_files, list) and folder_files:
            stages = entry.get("stages", [])
            ignored = set(entry.get("ignored", []) or [])
            linked_paths = set()
            linked_families = set()
            for stage in stages:
                if not isinstance(stage, dict):
                    continue
                for link in stage.get("links", []) or []:
                    key_str = str(link)
                    if key_str.startswith("@"):
                        linked_families.add(key_str[1:].casefold())
                        continue
                    try:
                        linked_families.add(family(Path(key_str))[0].casefold())
                    except Exception:
                        pass
                    try:
                        linked_paths.add(str(Path(key_str).resolve()).lower())
                    except Exception:
                        linked_paths.add(key_str.lower())

            for raw_item in folder_files:
                raw = raw_item.get("path") if isinstance(raw_item, dict) else raw_item
                if not isinstance(raw, str) or not raw.strip():
                    continue
                pth = Path(raw).expanduser()
                try:
                    if not pth.is_file() or pth.suffix.lower() not in TYPES:
                        continue
                    resolved = str(pth.resolve()).lower()
                except OSError:
                    continue
                try:
                    title = family(pth)[0]
                    fam_key = title.casefold()
                except Exception:
                    continue
                if resolved in linked_paths or fam_key in linked_families:
                    continue
                if title in ignored or ("@" + title) in ignored or pth.name in ignored:
                    continue
                if item_identity_keys(title, [str(pth)]) & ignored_keys:
                    continue
                assigned_stage_name = (
                    assignments.get(fam_key)
                    or assignments.get(resolved)
                    or assignments.get(str(pth).replace("\\", "/").lower())
                )
                assigned_stage = next((
                    stage for stage in stages
                    if isinstance(stage, dict) and assigned_stage_name and stage.get("name") == assigned_stage_name
                ), None)
                if assigned_stage is not None:
                    if not isinstance(assigned_stage.get("links"), list):
                        assigned_stage["links"] = []
                    assigned_stage["links"].append(str(pth))
                    linked_paths.add(resolved)
                    linked_families.add(fam_key)
                    continue
                hits = [
                    stage for stage in stages
                    if isinstance(stage, dict)
                    and matches(title, stage.get("keywords") or DEFAULTS.get(stage.get("name", ""), stage.get("name", "")))
                ]
                if len(hits) == 1 and entry.get("auto", True):
                    stage = hits[0]
                    if not isinstance(stage.get("links"), list):
                        stage["links"] = []
                    stage["links"].append(str(pth))
                    linked_paths.add(resolved)
                    linked_families.add(fam_key)
                else:
                    folder_pending.append((str(pth), title))

        snap = snapshot_project(entry)
        # Apply user stage layout overrides stored in state.v1.json. Manual
        # outputs.v1.json is never rewritten: base stages can be renamed or
        # hidden, added stages appear empty, and items of hidden stages are
        # surfaced in pending so documents are never silently lost.
        stage_renames = {}
        raw_stage_renames = wp.get("outputStageRenames")
        if isinstance(raw_stage_renames, dict):
            for key, value in raw_stage_renames.items():
                if str(key).strip() and isinstance(value, str) and value.strip():
                    stage_renames[str(key)] = value.strip()
        hidden_stage_keys = set()
        raw_hidden_stages = wp.get("outputHiddenStages")
        if isinstance(raw_hidden_stages, list):
            for value in raw_hidden_stages:
                if isinstance(value, str) and value.strip():
                    hidden_stage_keys.add(value.strip())
        visible_stages = []
        moved_from_hidden = []
        for stage in snap.get("stages", []) or []:
            stage_key = str(stage.get("key") or stage.get("name") or "")
            if stage_key in hidden_stage_keys:
                moved_from_hidden.extend(stage.get("items", []) or [])
                continue
            if stage_key in stage_renames:
                stage["name"] = stage_renames[stage_key]
            visible_stages.append(stage)
        if moved_from_hidden:
            existing_paths = set()
            for stage in visible_stages:
                for item in stage.get("items", []) or []:
                    for file in item.get("files", []) or []:
                        file_path = str(file.get("path", "") or "")
                        if file_path:
                            existing_paths.add(note_path(file_path))
            pending_list = snap.setdefault("pending", [])
            for item in pending_list:
                for file in item.get("files", []) or []:
                    file_path = str(file.get("path", "") or "")
                    if file_path:
                        existing_paths.add(note_path(file_path))
            for item in moved_from_hidden:
                files = [
                    file for file in (item.get("files", []) or [])
                    if not file.get("path") or note_path(str(file.get("path"))) not in existing_paths
                ]
                if not files:
                    continue
                for file in files:
                    file_path = str(file.get("path", "") or "")
                    if file_path:
                        existing_paths.add(note_path(file_path))
                moved = dict(item)
                moved["files"] = files
                moved["pending"] = True
                pending_list.append(moved)
            snap["pending"] = pending_list
        raw_added_stages = wp.get("outputAddedStages")
        if isinstance(raw_added_stages, list):
            existing_names = {str(stage.get("name", "")) for stage in visible_stages}
            for raw_added in raw_added_stages:
                if isinstance(raw_added, str):
                    added_name = raw_added.strip()
                    added_id = added_name
                elif isinstance(raw_added, dict):
                    added_name = str(raw_added.get("name", "") or "").strip()
                    added_id = str(raw_added.get("id", "") or raw_added.get("key", "") or added_name).strip()
                else:
                    continue
                if not added_name or added_name in existing_names:
                    continue
                visible_stages.append({
                    "key": added_id or added_name,
                    "name": added_name,
                    "status": "待梳理",
                    "note": "",
                    "branches": [],
                    "unread": 0,
                    "items": [],
                })
                existing_names.add(added_name)
        raw_stage_order = wp.get("outputStageOrder")
        if isinstance(raw_stage_order, list):
            order_keys = [
                str(value).strip() for value in raw_stage_order
                if isinstance(value, str) and value.strip()
            ]
            if order_keys:
                rank = {}
                for index, key in enumerate(order_keys):
                    if key not in rank:
                        rank[key] = index
                indexed_stages = list(enumerate(visible_stages))
                indexed_stages.sort(key=lambda pair: (
                    rank.get(str(pair[1].get("key") or pair[1].get("name") or ""), len(order_keys)),
                    pair[0],
                ))
                visible_stages = [stage for _, stage in indexed_stages]
        snap["stages"] = visible_stages
        if ignored_keys and snap.get("pending"):
            snap["pending"] = [
                item for item in snap["pending"]
                if not (item_identity_keys(
                    item.get("name", ""),
                    [file.get("path", "") for file in item.get("files", [])],
                ) & ignored_keys)
            ]
        if assignments and snap.get("pending"):
            stage_by_name = {stage.get("name"): stage for stage in snap.get("stages", [])}
            remaining_pending = []
            for item in snap["pending"]:
                candidates = {str(item.get("name", "")).casefold()}
                for file in item.get("files", []):
                    file_path = str(file.get("path", ""))
                    if not file_path:
                        continue
                    candidates.add(note_path(file_path))
                    candidates.add(file_path.replace("\\", "/").lower())
                    try:
                        candidates.add(family(Path(file_path))[0].casefold())
                    except Exception:
                        pass
                target_name = next((assignments[key] for key in candidates if key in assignments), "")
                target_stage = stage_by_name.get(target_name)
                if target_stage is None:
                    remaining_pending.append(item)
                    continue
                existing_paths = set()
                for existing_item in target_stage.get("items", []):
                    for existing_file in existing_item.get("files", []):
                        if existing_file.get("path"):
                            existing_paths.add(note_path(existing_file["path"]))
                new_files = [
                    file for file in item.get("files", [])
                    if not file.get("path") or note_path(file["path"]) not in existing_paths
                ]
                if not new_files:
                    continue
                target_stage.setdefault("items", []).append({
                    "name": item.get("name", ""),
                    "unread": 0,
                    "missingLatest": False,
                    "highest": "",
                    "warnings": [],
                    "files": item.get("files", []),
                    "classification": item.get("classification"),
                })
            snap["pending"] = remaining_pending
        if assignments and snap.get("stages"):
            # Reassign already-filed items in memory (outputs.v1.json is never
            # rewritten). Matching uses the same family/path keys as pending
            # assignments; moving an item merges files with an existing item of
            # the same name in the target stage.
            stage_by_name = {stage.get("name"): stage for stage in snap.get("stages", [])}
            for stage in snap.get("stages", []):
                remaining_items = []
                for item in list(stage.get("items", []) or []):
                    candidates = {str(item.get("name", "")).casefold()}
                    for file in item.get("files", []):
                        file_path = str(file.get("path", ""))
                        if not file_path:
                            continue
                        candidates.add(note_path(file_path))
                        candidates.add(file_path.replace("\\", "/").lower())
                        try:
                            candidates.add(family(Path(file_path))[0].casefold())
                        except Exception:
                            pass
                    target_name = next((assignments[key] for key in candidates if key in assignments), "")
                    target_stage = stage_by_name.get(target_name)
                    if target_stage is None or target_stage is stage:
                        remaining_items.append(item)
                        continue
                    existing = next(
                        (
                            other for other in target_stage.get("items", [])
                            if isinstance(other, dict) and other.get("name") == item.get("name")
                        ),
                        None,
                    )
                    if existing is not None:
                        existing_paths = {
                            note_path(f.get("path", ""))
                            for f in existing.get("files", []) if f.get("path")
                        }
                        for f in item.get("files", []):
                            fp = f.get("path", "")
                            if fp and note_path(fp) not in existing_paths:
                                existing.setdefault("files", []).append(f)
                                existing_paths.add(note_path(fp))
                    else:
                        target_stage.setdefault("items", []).append(item)
                stage["items"] = remaining_items
            for stage in snap.get("stages", []):
                stage["unread"] = sum(int(i.get("unread") or 0) for i in stage.get("items", []) or [])
        if folder_pending:
            pending = snap.get("pending", [])
            existing_paths = set()
            seen_families = set()

            for st in snap.get("stages", []):
                for it in st.get("items", []):
                    for f in it.get("files", []):
                        pth = f.get("path", "")
                        if pth:
                            existing_paths.add(note_path(pth))
            for it in pending:
                for f in it.get("files", []):
                    pth = f.get("path", "")
                    if pth:
                        try:
                            seen_families.add(family(Path(pth))[0].casefold())
                        except Exception:
                            pass
            for path_str, title in folder_pending:
                resolved = note_path(path_str)
                if resolved in existing_paths:
                    continue
                try:
                    fam_key = family(Path(path_str))[0].casefold()
                except Exception:
                    continue
                if fam_key in seen_families:
                    continue
                try:
                    pend = pending_item({"key": path_str, "title": title})
                except Exception:
                    pend = None
                if pend and pend.get("files"):
                    pending.append(pend)
                    seen_families.add(fam_key)
                    existing_paths.add(resolved)
            snap["pending"] = pending
        snap["projectId"] = wp.get("id", "")
        snap["code"] = wp.get("code", "") or entry.get("code", "")
        snap["name"] = wp.get("name", "") or entry.get("name", "")
        out.append(snap)
    return {"generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"), "source": "project-workbench/outputs.v1.json", "projects": out, "archive": {}}


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    print(json.dumps(build(), ensure_ascii=False))
