#!/usr/bin/env python3
"""Switch the App target's Release build to manual App Store signing (used only on GitHub, never committed).

Usage: ios-release-signing.py TEAM_ID PROFILE_NAME BUILD_NUMBER

Only the App target's Release block is changed, so the Capacitor Swift packages are not
asked to carry a provisioning profile (which they would reject).
"""
import re
import sys

team, profile, build = sys.argv[1:4]
path = "ios/App/App.xcodeproj/project.pbxproj"
text = open(path, encoding="utf-8").read()

# The App target's Release block is the one that names the bundle id and ends with name = Release.
pattern = re.compile(r"(/\* Release \*/ = \{\s*isa = XCBuildConfiguration;\s*buildSettings = \{)(.*?)(\};\s*name = Release;)", re.S)
done = 0

def patch(m):
    global done
    body = m.group(2)
    if "PRODUCT_BUNDLE_IDENTIFIER" not in body:
        return m.group(0)
    body = re.sub(r"\n\s*(CODE_SIGN_STYLE|CODE_SIGN_IDENTITY|DEVELOPMENT_TEAM|PROVISIONING_PROFILE_SPECIFIER|CURRENT_PROJECT_VERSION) = [^;]*;", "", body)
    extra = (
        '\n\t\t\t\tCODE_SIGN_STYLE = Manual;'
        '\n\t\t\t\tCODE_SIGN_IDENTITY = "Apple Distribution";'
        f'\n\t\t\t\tDEVELOPMENT_TEAM = {team};'
        f'\n\t\t\t\tPROVISIONING_PROFILE_SPECIFIER = "{profile}";'
        f'\n\t\t\t\tCURRENT_PROJECT_VERSION = {build};'
    )
    done += 1
    return m.group(1) + extra + body + m.group(3)

text = pattern.sub(patch, text)
if done != 1:
    sys.exit(f"Expected one App Release configuration, patched {done}")
open(path, "w", encoding="utf-8").write(text)
print(f"Release signing: team {team}, profile '{profile}', build {build}")
