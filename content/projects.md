+++
title = "Projects"
description = "Firmware, security, and systems projects by Alexis Lecam: UEFI applications, hypervisors, obfuscation tooling, and more."
readingtime = false
+++

A selection of things I've built or I'm building. I list selected projects rather than every repository, and I skip bare forks and repos where I can't explain my own contribution.

## Featured

{{< project name="Hypervyse" emoji="🧪" url="https://github.com/AstonishedLiker/Hypervyse" status="experimental" statusLabel="Experimental" tagline="A modular hypervisor framework targeting UEFI firmware." tags="EDK II,C,Python,Buildroot" >}}
I'm building Hypervyse with [Evann Borde](https://spxnso.fr/), a modular hypervisor framework for UEFI firmware. It's still early and experimental, so I'm keeping the details light for now.
{{< /project >}}

{{< project name="SnakePkg" emoji="🐍" url="https://github.com/AstonishedLiker/SnakePkg" status="complete" statusLabel="Complete" tagline="The classic Snake game reimagined as a UEFI application." tags="EDK II,C,GOP,HII,QEMU" >}}
I built a fully native UEFI graphical application with EDK II, with direct input handling, framebuffer rendering via the **Graphics Output Protocol (GOP)**, and HII-based media integration. I developed and debugged it in QEMU with LLDB symbol loading, and ran it on real hardware.

I documented the whole process, from UEFI boot-flow theory to a playable game, in my article: [Snake in... UEFI?](/posts/snake-in-uefi/).
{{< /project >}}

{{< project name="VariableStatusPkg" emoji="🔍" url="https://github.com/AstonishedLiker/VariableStatusPkg" status="active" statusLabel="v1.0.0" tagline="Inspect arbitrary UEFI variables: existence, size, attributes, and locking." tags="C,EDK II,UEFI" >}}
I wrote a C / EDK II application that reports a UEFI variable's existence, size, attributes, and locking information via `EDKII_VARIABLE_POLICY_PROTOCOL`. When that protocol is unavailable, it falls back to a **write-probe**, which is less precise since an accepted write doesn't prove the absence of restrictions.
{{< /project >}}

{{< project name="Solder" emoji="🏗️" url="https://github.com/1suite/Solder" status="active" statusLabel="v1.0.0" tagline="A Luau bundler for Roblox .rbxm / .rbxmx models." tags="Luau,Lune,Pesde,Roblox" >}}
I built Solder to combine scripts and folders into a single module, with optional runtime macros and preserved hierarchy for seamless integration. It's built with Lune and distributed via Pesde, with line tracking, root override, and input validation. v1.0.0 is out.
{{< /project >}}

{{< project name="Discograph" emoji="🕸️" url="https://github.com/AstonishedLiker/discograph" tagline="Interactive NetworkX graphs from ReviewDB data." tags="Python,NetworkX" >}}
I built Discograph to turn ReviewDB data into an interactive NetworkX graph, with asynchronous crawling and Louvain community detection, exported as an HTML visualization. Since it maps relationships between people, I was careful with privacy and consent.
{{< /project >}}

## Experimental & In Progress

{{< project name="GoDebian" emoji="📷" status="in-progress" statusLabel="In progress" tagline="Hardware reverse-engineering and Debian on a GoPro HERO7 Silver." tags="Reverse Engineering,ARM,Debian,Linux" >}}
I'm reverse-engineering a GoPro HERO7 Silver and getting Debian running on it. It's an ongoing hardware project, so I'm keeping the details high-level for now.
{{< /project >}}

{{< project name="OneObfuscator" emoji="🧩" url="https://obfuscator.fr" status="in-progress" statusLabel="In progress" tagline="A Luau obfuscator for advanced software protection." tags="C#,Luau,Obfuscation" >}}
I'm building OneObfuscator with [Evann Borde](https://spxnso.fr/), a Luau obfuscator with control-flow and instruction-level transformations. It's written in C#, and I develop it alongside Hydronium on my self-hosted Gitea instance.
{{< /project >}}

{{< project name="Hydronium" titleImage="hydronium.svg" url="https://hydronium.obfuscator.fr" status="in-progress" statusLabel="In progress" tagline="An SSA IR compiler for Luau, written in C# on .NET 10." tags="C#,Luau,Compiler" >}}
I'm building Hydronium (H₃O) with [Evann Borde](https://spxnso.fr/), an SSA IR compiler for Luau written in C# on .NET 10. It parses Luau source with [Loretta](https://loretta-oss.dev/), lowers it into its own SSA-form intermediate representation, runs an optimization pipeline over that IR, and emits Luau source back out. OneObfuscator uses Hydronium as its compiler and performs its obfuscation passes on that IR. I develop both on my self-hosted Gitea instance.
{{< /project >}}

## Smaller Projects & PoCs

{{< project name="HyperText" emoji="📝" url="https://github.com/AstonishedLiker/HyperText" status="historical" statusLabel="Cancelled" tagline="A Luau library for safely manipulating Roblox RichText." tags="Luau,Roblox" >}}
I wrote a focused Luau library for safely manipulating Roblox RichText. It's cancelled now, but it was a fun experiment.
{{< /project >}}

{{< project name="NaiveBruteforcer" emoji="🎲" url="https://github.com/AstonishedLiker/NaiveBruteforcer" status="historical" statusLabel="PoC" tagline="A C# proof of concept concerning a 31-bit PCG32 seed." tags="C#,Security,PoC" >}}
A C# proof of concept I wrote to explore the limits of a 31-bit PCG32 seed. Just a fun experiment.
{{< /project >}}

{{< project name="france-ioi-bot" logo="france-ioi-bot.png" url="https://github.com/AstonishedLiker/france-ioi-bot" status="historical" statusLabel="School project" tagline="A Python automation bot for France-IOI." tags="Python,Automation" >}}
This project started as a dare with my NSI (computer science) teachers: to get a perfect grade by building a working automation system tied to a France-IOI exercise grade during the first trimester.
{{< /project >}}

{{< project name="githunt" emoji="🏹" url="https://github.com/AstonishedLiker/githunt" status="historical" statusLabel="Side project" tagline="An advanced git intelligence analysis engine." tags="Python,Git" >}}
A side project I built a while back: an advanced git intelligence analysis engine in Python.
{{< /project >}}

## Historical

{{< project name="SecureLuaVirtualMachine" emoji="🗄️" url="https://devforum.roblox.com/t/secureluavirtualmachine-controlled-execution-environment/2774729" status="historical" statusLabel="Historical" tagline="An early controlled-execution-environment experiment for Luau." tags="Luau,Roblox" >}}
An early experiment of mine: a controlled execution environment for Luau. It's unmaintained and the code is messy, so I don't recommend depending on it. I keep it up to show how I've evolved.
{{< /project >}}
