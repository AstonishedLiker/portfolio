+++
title = "Projects"
description = "Firmware, security, and systems projects by Alexis Lecam: UEFI applications, hypervisors, obfuscation tooling, and more."
readingtime = false
+++

A selection of things I've built or I'm building. I list selected projects rather than every repository, and I skip bare forks and repos where I can't explain my own contribution.

## Featured

{{< project name="Hypervyse" emoji="🧪" url="https://github.com/AstonishedLiker/Hypervyse" status="experimental" statusLabel="Experimental" tagline="A modular hypervisor framework targeting UEFI firmware." tags="EDK II,C,Python,Buildroot" >}}
I'm building Hypervyse with **Evann Borde**. It's a modular hypervisor framework targeting UEFI firmware, aimed at advanced instrumentation and remote administration through a sideloaded Linux VM. It's experimental and very much a work in progress.
{{< /project >}}

{{< project name="SnakePkg" emoji="🐍" url="https://github.com/AstonishedLiker/SnakePkg" status="active" statusLabel="Active" tagline="The classic Snake game reimagined as a UEFI application." tags="EDK II,C,GOP,HII,QEMU" >}}
I built a fully native UEFI graphical application with EDK II, with direct input handling, framebuffer rendering via the **Graphics Output Protocol (GOP)**, and **HII**-based media integration. I developed and debugged it in **QEMU** with **LLDB** symbol loading, and ran it on **real hardware**.

I documented the whole process, from UEFI boot-flow theory to a playable game, in my article: [Snake in... UEFI?](/posts/snake-in-uefi/).
{{< /project >}}

{{< project name="VariableStatusPkg" emoji="🔍" url="https://github.com/AstonishedLiker/VariableStatusPkg" status="active" statusLabel="v1.0.0" tagline="Inspect arbitrary UEFI variables: existence, size, attributes, and locking." tags="C,EDK II,UEFI" >}}
I wrote a C / EDK II application that reports a UEFI variable's existence, size, attributes, and locking information via `EDKII_VARIABLE_POLICY_PROTOCOL`. When that protocol is unavailable, it falls back to a **write-probe**, which is less precise since an accepted write doesn't prove the absence of restrictions.
{{< /project >}}

{{< project name="Solder" emoji="🏗️" url="https://github.com/1suite/Solder" status="active" statusLabel="v1.0.0" tagline="A Luau bundler for Roblox .rbxm / .rbxmx models." tags="Luau,Lune,Pesde,Roblox" >}}
I built Solder to combine scripts and folders into a single module, with optional runtime macros and preserved hierarchy for seamless integration. It's built with **Lune** and distributed via **Pesde**, with line tracking, root override, and input validation. v1.0.0 is out.
{{< /project >}}

## Experimental & In Progress

{{< project name="GoDebian" emoji="📷" status="in-progress" statusLabel="In progress" tagline="Hardware reverse-engineering and Debian on a GoPro HERO7 Silver." tags="Reverse Engineering,ARM,Debian,Linux" >}}
I'm reverse-engineering a **GoPro HERO7 Silver** (codename *Tasmania*, APQ8053 SoC) and running Debian on it. So far I've gained root and fastboot access, analyzed the bootloader and partitions, and gotten **Debian 13 armhf** running with ADB, automatic 2.4 GHz WiFi, DHCP, and internet connectivity. The graphical **LXDE** setup is still experimental. I'm writing up my objectives, methodology, failures, and safety lessons, and I'm keeping credentials and destructive procedures out of it.
{{< /project >}}

{{< project name="Discograph" emoji="🕸️" url="https://github.com/AstonishedLiker/discograph" status="in-progress" statusLabel="In progress" tagline="Interactive NetworkX graphs from ReviewDB data." tags="Python,NetworkX,Async" >}}
I'm building Discograph to turn ReviewDB data into an interactive **NetworkX** graph, using asynchronous crawling and **Louvain** community detection, exported as an HTML visualization. Since it maps relationships between people, I'm careful about **privacy, consent, data-source terms, and intended use**.
{{< /project >}}

{{< project name="OneObfuscator" emoji="🧩" url="https://obfuscator.fr" status="in-progress" statusLabel="In progress" tagline="A proprietary Luau obfuscator for advanced software protection." tags="Luau,Obfuscation" >}}
I'm building OneObfuscator, a proprietary Luau obfuscator with advanced control-flow and instruction-level transformations, focused on legitimate educational use and clean architecture. I develop it alongside **Hydronium** on my self-hosted **Gitea** instance.
{{< /project >}}

{{< project name="AI-assisted firmware-analysis tooling" emoji="🔬" status="in-progress" statusLabel="In development" tagline="Self-hosted tooling that brings AI assistance to firmware reverse engineering." tags="Python,UEFI,Tooling" >}}
I build self-hosted, AI-assisted firmware-analysis tooling (UEFITool and Ghidra integrations) with pinned dependencies and authenticated, shared firmware-file workflows. I'm also working on a **Secure Boot Fuzzer** (in development) and **Intelstral** (planned).
{{< /project >}}

## Smaller Projects & PoCs

{{< project name="HyperText" emoji="📝" url="https://github.com/AstonishedLiker/HyperText" status="active" statusLabel="Active" tagline="A Luau library for safely manipulating Roblox RichText." tags="Luau,Roblox" >}}
I wrote a focused Luau library for safely manipulating Roblox RichText.
{{< /project >}}

{{< project name="NaiveBruteforcer" emoji="🎲" url="https://github.com/AstonishedLiker/NaiveBruteforcer" status="historical" statusLabel="PoC" tagline="A C# proof of concept concerning a 31-bit PCG32 seed." tags="C#,Security,PoC" >}}
An educational C# proof of concept I wrote exploring the limits of a 31-bit PCG32 seed. It's for learning, not production.
{{< /project >}}

{{< project name="france-ioi-bot" emoji="🤖" url="https://github.com/AstonishedLiker/france-ioi-bot" status="historical" statusLabel="PoC" tagline="A Python educational proof of concept for France-IOI." tags="Python,Automation,PoC" >}}
An **educational** Python proof of concept I wrote for local scraping and automation on France-IOI, for learning and authorized use only.
{{< /project >}}

{{< project name="githunt" emoji="🏹" url="https://github.com/AstonishedLiker/githunt" status="in-progress" statusLabel="In progress" tagline="My advanced git intelligence analysis engine." tags="Python,Git" >}}
I'm building githunt, an advanced git intelligence analysis engine in Python.
{{< /project >}}

## Historical

{{< project name="SecureLuaVirtualMachine" emoji="🗄️" status="historical" statusLabel="Historical" tagline="An early controlled-execution-environment experiment for Luau." tags="Luau,Roblox,Historical" >}}
An early experiment of mine: a controlled execution environment for Luau. It's unmaintained and the code is messy, so I don't recommend depending on it. I keep it up to show how I've evolved.
{{< /project >}}
