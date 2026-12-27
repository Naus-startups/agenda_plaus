const { withProjectBuildGradle } = require("expo/config-plugins");

/*
 * As bibliotecas Android do Expo já vêm no node_modules (local-maven-repo) e não existem no
 * Maven Central. Mesmo assim o Gradle pergunta lá primeiro; se o servidor responder 429 em vez
 * de 404, a build falha sem chegar à cópia local. Com isto, só são procuradas em pastas locais.
 * O BlurView (do expo-blur) tem o mesmo problema, mas só existe no JitPack.
 */
const MARKER = "// agenda+: bibliotecas do Expo só a partir do node_modules";

const RULE = `${MARKER}
allprojects {
  repositories.withType(MavenArtifactRepository).configureEach { repo ->
    if (repo.url.scheme != 'file') {
      repo.content {
        excludeGroup 'host.exp.exponent'
        excludeGroupByRegex 'expo\\\\.modules\\\\..*'
      }
    }
    if (repo.url.scheme != 'file' && !repo.url.host?.endsWith('jitpack.io')) {
      repo.content { excludeGroup 'com.github.Dimezis' }
    }
  }
}
`;

// Antes do bloco allprojects do modelo, para apanhar os repositórios à medida que são criados.
function addRule(contents) {
  if (contents.includes(MARKER)) return contents;
  if (!/^allprojects \{/m.test(contents)) throw new Error("withLocalExpoModules: bloco allprojects não encontrado em android/build.gradle.");
  return contents.replace(/^allprojects \{/m, () => `${RULE}\nallprojects {`);
}

module.exports = (config) =>
  withProjectBuildGradle(config, (mod) => {
    mod.modResults.contents = addRule(mod.modResults.contents);
    return mod;
  });
module.exports.addRule = addRule;
