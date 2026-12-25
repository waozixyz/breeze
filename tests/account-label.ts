import { print } from "ziran";
import { accountLabel } from "../src/navigation/account-label";

if (
  accountLabel(true, "waozi", "Profile") !== "@waozi" ||
  accountLabel(true, " @waozi ", "Profile") !== "@waozi" ||
  accountLabel(true, "@@waozi", "Profile") !== "@waozi" ||
  accountLabel(true, "", "Perfil") !== "Perfil" ||
  accountLabel(true, "  @  ", "Perfil") !== "Perfil" ||
  accountLabel(false, "previous", "Perfil") !== "Perfil"
) throw "Invalid launcher profile label";
print("PASS launcher username, prefix, signed-out and translated fallback");
