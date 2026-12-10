---
type: note
tags:
 - docker
title: Mounting a directory in a running Docker sandbox
permalink: sbx-mount
---

{: .info}
**tl;dr:** Use `sbx mount` to bind-mount a host directory into an already-running Docker sandbox, without recreating it.

<!--more-->

`sbx mount` does not show up in the top-level `sbx --help`, which makes it easy to miss, but it does mount a host directory into a running sandbox, given its name[^ls]:
```bash
sbx mount my-sandbox /path/on/host:/path/in/sandbox
```

The mount is read-write by default, but you can append `:ro` for read-only access:
```bash
sbx mount my-sandbox /path/on/host:/path/in/sandbox:ro
```

{: .info title="Notes:"}
 - You can omit `:/path/in/sandbox` to mount the directory at the same path inside the sandbox as on the host.
 - Mounts persist across `sbx stop` and restarts.

[^ls]: To find your sandbox's name, run `sbx ls` on the host, or `echo $SANDBOX_NAME` inside the sandbox.
