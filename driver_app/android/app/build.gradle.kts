plugins {
    id("com.android.application")
    id("kotlin-android")
    id("dev.flutter.flutter-gradle-plugin")
}

val releaseStoreFile = providers.environmentVariable("BUSORA_ANDROID_KEYSTORE").orNull
val releaseStorePassword = providers.environmentVariable("BUSORA_ANDROID_STORE_PASSWORD").orNull
val releaseKeyAlias = providers.environmentVariable("BUSORA_ANDROID_KEY_ALIAS").orNull
val releaseKeyPassword = providers.environmentVariable("BUSORA_ANDROID_KEY_PASSWORD").orNull
val signingValues = listOf(releaseStoreFile, releaseStorePassword, releaseKeyAlias, releaseKeyPassword)
val hasReleaseSigning = signingValues.any { !it.isNullOrBlank() }
if (hasReleaseSigning) {
    require(signingValues.all { !it.isNullOrBlank() }) {
        "Set all four BUSORA_ANDROID signing environment variables."
    }
}

android {
    if (hasReleaseSigning) {
        signingConfigs.create("busoraRelease") {
            storeFile = file(requireNotNull(releaseStoreFile))
            require(requireNotNull(storeFile).isFile) { "Configured Busora keystore file does not exist." }
            storePassword = releaseStorePassword
            keyAlias = releaseKeyAlias
            keyPassword = releaseKeyPassword
        }
    }

    namespace = "com.example.Busora"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    // ✅ Java 11 + Desugaring enable
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
        isCoreLibraryDesugaringEnabled = true
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_11.toString()
    }

    defaultConfig {
        applicationId = "com.example.Busora"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (hasReleaseSigning) "busoraRelease" else "debug")
        }
    }
}

flutter {
    source = "../.."
}

dependencies {
    // ✅ Required for desugaring
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}
